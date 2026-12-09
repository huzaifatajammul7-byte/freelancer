import express from 'express';
import crypto from 'node:crypto';
import { db } from '../db/database.ts';
import {
  authLimiter,
  hashPassword,
  verifyPassword,
  signToken,
  requireAuth,
  isValidEmail,
  isValidPhoneNumber,
  sanitizeSafeUrl,
  assertPlainString,
  type AuthenticatedRequest,
} from '../middleware/security.ts';
import { getClientProfileCompletion, serializeClientProfile } from '../utils/clientProfile.ts';
import { getOnboardingState } from '../utils/onboarding.ts';
import { isEmailDeliveryConfigured, sendVerificationEmail } from '../utils/email.ts';
import type { User } from '../types.ts';

const router = express.Router();

function buildOnboarding(user: User) {
  const profile =
    user.accountType === 'freelancer'
      ? db.state.freelancerProfiles.find((p) => p.userId === user.id) ?? null
      : null;
  const skillResultCount = db.state.assessmentResults.filter((r) => r.userId === user.id).length;
  return getOnboardingState(user, profile, skillResultCount);
}

function safeTokenEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

function sanitizeUser(user: User) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    accountType: user.accountType,
    emailVerified: user.emailVerified,
    status: user.status,
    notificationPrefs: user.notificationPrefs,
    createdAt: user.createdAt,
  };
}

router.post('/signup', authLimiter, async (req, res) => {
  const fullName = assertPlainString(req.body?.fullName, 120);
  const emailRaw = assertPlainString(req.body?.email, 254).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const confirmPassword = typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';
  const accountType = req.body?.accountType;

  if (fullName.length < 2) {
    res.status(400).json({ error: 'Full Name must be at least 2 characters.' });
    return;
  }
  if (!isValidEmail(emailRaw)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }
  if (password !== confirmPassword) {
    res.status(400).json({ error: 'Password and Confirm Password do not match.' });
    return;
  }
  if (accountType !== 'freelancer' && accountType !== 'client') {
    res.status(400).json({ error: 'Please select either Freelancer or Client as your account type.' });
    return;
  }

  const existing = db.state.users.find((u) => u.email.toLowerCase() === emailRaw);
  if (existing) {
    res.status(409).json({ error: 'An account with this email address already exists.' });
    return;
  }

  const userId = db.newId('usr');
  const verificationToken = crypto.randomBytes(16).toString('hex');
  const now = new Date().toISOString();

  const newUser: User = {
    id: userId,
    fullName,
    email: emailRaw,
    passwordHash: hashPassword(password),
    accountType,
    emailVerified: false,
    verificationToken,
    status: 'active',
    notificationPrefs: {
      emailProposals: true,
      emailMessages: true,
      emailProjectUpdates: true,
      inAppAlerts: true,
    },
    createdAt: now,
  };

  db.state.users.push(newUser);

  if (accountType === 'freelancer') {
    db.state.freelancerProfiles.push({
      id: db.newId('fp'),
      userId,
      fullName,
      avatarUrl: '',
      title: 'Independent Freelancer',
      about: '',
      hourlyRate: 40,
      location: '',
      skills: [],
      education: [],
      experience: [],
      cvFile: null,
      verificationStatus: 'Not Verified',
      aiAssessmentScore: null,
      interviewScore: null,
      interviewAssessment: null,
      completedProjectsCount: 0,
      profileVisibility: 'public',
      shortlistedByClientIds: [],
      updatedAt: now,
    });
  } else {
    db.state.clientProfiles.push({
      id: db.newId('cp'),
      userId,
      fullName,
      avatarUrl: '',
      companyName: '',
      contactEmail: emailRaw,
      phoneNumber: '',
      country: '',
      industry: '',
      location: '',
      about: '',
      hiringRequirements: '',
      verifiedPaymentSandbox: false,
      profileCompleted: false,
      updatedAt: now,
    });
  }

  db.addNotification(
    userId,
    'system',
    'Welcome to FreelanceHub',
    accountType === 'freelancer'
      ? 'Complete your profile and take a skill assessment to stand out fairly to clients.'
      : 'Complete your client profile to unlock posting projects and hiring verified talent.',
    accountType === 'freelancer' ? '/assessments' : '/client/dashboard'
  );
  db.addAuditLog(userId, emailRaw, 'USER_REGISTERED', 'user', userId, `Registered as ${accountType}`);
  db.persist();

  const delivery = await sendVerificationEmail({
    to: emailRaw,
    fullName,
    code: verificationToken,
  });

  const token = signToken({ userId, email: emailRaw, accountType });
  const createdClientProfile =
    accountType === 'client'
      ? serializeClientProfile(
          db.state.clientProfiles.find((cp) => cp.userId === userId),
          newUser
        )
      : null;

  res.status(201).json({
    token,
    user: sanitizeUser(newUser),
    clientProfile: createdClientProfile,
    onboarding: buildOnboarding(newUser),
    emailSent: delivery.sent,
    // Only exposed for local development when no mail provider is configured.
    verificationPreviewToken: isEmailDeliveryConfigured() ? null : verificationToken,
  });
});

router.post('/login', authLimiter, async (req, res) => {
  const emailRaw = assertPlainString(req.body?.email, 254).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!isValidEmail(emailRaw) || !password) {
    res.status(400).json({ error: 'Email address and password are required.' });
    return;
  }

  const user = db.state.users.find((u) => u.email.toLowerCase() === emailRaw);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email address or password.' });
    return;
  }

  if (user.status === 'suspended') {
    res.status(403).json({ error: 'This account has been suspended. Please contact Help and Support.' });
    return;
  }

  const token = signToken({
    userId: user.id,
    email: user.email,
    accountType: user.accountType,
  });

  const clientProfile =
    user.accountType === 'client'
      ? serializeClientProfile(
          db.state.clientProfiles.find((cp) => cp.userId === user.id),
          user
        )
      : null;

  let emailSent = false;
  if (!user.emailVerified && user.verificationToken) {
    const delivery = await sendVerificationEmail({
      to: user.email,
      fullName: user.fullName,
      code: user.verificationToken,
      isResend: true,
    });
    emailSent = delivery.sent;
  }

  res.json({
    token,
    user: sanitizeUser(user),
    clientProfile,
    onboarding: buildOnboarding(user),
    emailSent,
    // Only exposed for local development when no mail provider is configured.
    verificationPreviewToken:
      user.emailVerified || isEmailDeliveryConfigured() ? null : user.verificationToken,
  });
});

router.post('/verify-email', requireAuth, authLimiter, (req: AuthenticatedRequest, res) => {
  const user = db.state.users.find((u) => u.id === req.auth?.userId);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  if (user.emailVerified) {
    res.json({
      user: sanitizeUser(user),
      onboarding: buildOnboarding(user),
      message: 'Email address is already verified.',
    });
    return;
  }

  const submittedToken = assertPlainString(req.body?.token, 128);
  const expectedToken = user.verificationToken ?? '';
  if (!submittedToken || !expectedToken || !safeTokenEqual(submittedToken, expectedToken)) {
    db.addAuditLog(
      user.id,
      user.email,
      'EMAIL_VERIFICATION_FAILED',
      'user',
      user.id,
      'Rejected an invalid or expired email verification code'
    );
    db.persist();
    res.status(400).json({
      error: 'That verification code is invalid or expired. Request a new code and try again.',
    });
    return;
  }

  user.emailVerified = true;
  user.verificationToken = null;
  db.addAuditLog(user.id, user.email, 'EMAIL_VERIFIED', 'user', user.id, 'Confirmed email address verification');
  db.addNotification(
    user.id,
    'system',
    'Email address verified',
    user.accountType === 'freelancer'
      ? 'Next: complete a skill assessment and the AI interview to unlock profile editing and proposals.'
      : 'Your account is verified. You can now post and manage projects.',
    user.accountType === 'freelancer' ? '/onboarding' : '/client/dashboard'
  );
  db.persist();

  res.json({
    user: sanitizeUser(user),
    onboarding: buildOnboarding(user),
    message: 'Email address verified successfully.',
  });
});

router.post('/resend-verification', requireAuth, authLimiter, async (req: AuthenticatedRequest, res) => {
  const user = db.state.users.find((u) => u.id === req.auth?.userId);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  if (user.emailVerified) {
    res.status(400).json({ error: 'This email address is already verified.' });
    return;
  }

  user.verificationToken = crypto.randomBytes(16).toString('hex');
  db.addAuditLog(user.id, user.email, 'EMAIL_VERIFICATION_RESENT', 'user', user.id, 'Issued a new email verification code');
  db.persist();

  const delivery = await sendVerificationEmail({
    to: user.email,
    fullName: user.fullName,
    code: user.verificationToken,
    isResend: true,
  });

  res.json({
    message: delivery.sent
      ? 'A new verification code has been emailed to you.'
      : 'A new verification code has been issued for this account.',
    emailSent: delivery.sent,
    verificationPreviewToken: isEmailDeliveryConfigured() ? null : user.verificationToken,
  });
});

router.post('/reset-password', authLimiter, (req, res) => {
  const emailRaw = assertPlainString(req.body?.email, 254).toLowerCase();
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  const confirmPassword = typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : '';

  if (!isValidEmail(emailRaw)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (newPassword.length < 8) {
    res.status(400).json({ error: 'New password must be at least 8 characters long.' });
    return;
  }
  if (newPassword !== confirmPassword) {
    res.status(400).json({ error: 'New password and confirmation do not match.' });
    return;
  }

  const user = db.state.users.find((u) => u.email.toLowerCase() === emailRaw && u.accountType !== 'admin');
  if (!user) {
    res.status(404).json({ error: 'No standard user account matched that email address.' });
    return;
  }

  user.passwordHash = hashPassword(newPassword);
  db.addAuditLog(user.id, user.email, 'PASSWORD_RESET', 'user', user.id, 'Completed password reset flow');
  db.persist();
  res.json({ message: 'Password updated successfully. You can now log in with your new password.' });
});

router.post('/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  const user = db.state.users.find((u) => u.id === req.auth?.userId);

  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  if (!verifyPassword(currentPassword, user.passwordHash)) {
    res.status(400).json({ error: 'Current password is incorrect.' });
    return;
  }
  if (newPassword.length < 8) {
    res.status(400).json({ error: 'New password must be at least 8 characters.' });
    return;
  }

  user.passwordHash = hashPassword(newPassword);
  db.persist();
  res.json({ message: 'Password changed successfully.' });
});

router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.auth?.accountType === 'admin') {
    res.json({
      user: {
        id: 'admin-root',
        fullName: 'Platform Administrator',
        email: req.auth.email,
        accountType: 'admin',
        emailVerified: true,
        status: 'active',
        notificationPrefs: {
          emailProposals: true,
          emailMessages: true,
          emailProjectUpdates: true,
          inAppAlerts: true,
        },
        createdAt: new Date().toISOString(),
      },
    });
    return;
  }

  const user = db.state.users.find((u) => u.id === req.auth?.userId);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const rawFreelancerProfile = db.state.freelancerProfiles.find((p) => p.userId === user.id) ?? null;
  const freelancerProfile = rawFreelancerProfile
    ? {
        ...rawFreelancerProfile,
        aiAssessmentScore: rawFreelancerProfile.aiAssessmentScore ?? null,
        interviewScore:
          rawFreelancerProfile.interviewScore ??
          rawFreelancerProfile.interviewAssessment?.score ??
          null,
      }
    : null;
  const rawClientProfile = db.state.clientProfiles.find((p) => p.userId === user.id) ?? null;
  const clientProfile = serializeClientProfile(rawClientProfile, user);

  res.json({
    user: sanitizeUser(user),
    freelancerProfile,
    clientProfile,
    onboarding: buildOnboarding(user),
  });
});

router.put('/settings', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = db.state.users.find((u) => u.id === req.auth?.userId);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  if (typeof req.body?.fullName === 'string' && req.body.fullName.trim().length >= 2) {
    user.fullName = req.body.fullName.trim().slice(0, 120);
    const fp = db.state.freelancerProfiles.find((p) => p.userId === user.id);
    if (fp) fp.fullName = user.fullName;
    const cp = db.state.clientProfiles.find((p) => p.userId === user.id);
    if (cp) cp.fullName = user.fullName;
  }

  if (req.body?.notificationPrefs && typeof req.body.notificationPrefs === 'object') {
    const p = req.body.notificationPrefs as Record<string, unknown>;
    user.notificationPrefs = {
      emailProposals: Boolean(p.emailProposals ?? user.notificationPrefs.emailProposals),
      emailMessages: Boolean(p.emailMessages ?? user.notificationPrefs.emailMessages),
      emailProjectUpdates: Boolean(p.emailProjectUpdates ?? user.notificationPrefs.emailProjectUpdates),
      inAppAlerts: Boolean(p.inAppAlerts ?? user.notificationPrefs.inAppAlerts),
    };
  }

  if (user.accountType === 'client' && req.body?.clientProfile && typeof req.body.clientProfile === 'object') {
    const cp = db.state.clientProfiles.find((c) => c.userId === user.id);
    const input = req.body.clientProfile as Record<string, unknown>;
    if (cp) {
      if (typeof input.fullName === 'string' && input.fullName.trim().length >= 2) {
        cp.fullName = assertPlainString(input.fullName, 120);
        user.fullName = cp.fullName;
      }
      if (typeof input.avatarUrl === 'string') {
        cp.avatarUrl = sanitizeSafeUrl(input.avatarUrl);
      }
      if (typeof input.companyName === 'string') cp.companyName = assertPlainString(input.companyName, 120);
      if (typeof input.contactEmail === 'string') {
        const nextEmail = assertPlainString(input.contactEmail, 254).toLowerCase();
        if (nextEmail && !isValidEmail(nextEmail)) {
          res.status(400).json({ error: 'Please enter a valid Contact Email address.' });
          return;
        }
        cp.contactEmail = nextEmail;
      }
      if (typeof input.phoneNumber === 'string') {
        const nextPhone = assertPlainString(input.phoneNumber, 30);
        if (nextPhone && !isValidPhoneNumber(nextPhone)) {
          res.status(400).json({ error: 'Please enter a valid Phone Number.' });
          return;
        }
        cp.phoneNumber = nextPhone;
      }
      if (typeof input.country === 'string') cp.country = assertPlainString(input.country, 80);
      if (typeof input.industry === 'string') cp.industry = assertPlainString(input.industry, 100);
      if (typeof input.location === 'string') cp.location = assertPlainString(input.location, 100);
      if (typeof input.about === 'string') cp.about = assertPlainString(input.about, 2000);
      if (typeof input.hiringRequirements === 'string') {
        cp.hiringRequirements = assertPlainString(input.hiringRequirements, 1000);
      }
      if (typeof input.verifiedPaymentSandbox === 'boolean') cp.verifiedPaymentSandbox = input.verifiedPaymentSandbox;
      cp.profileCompleted = getClientProfileCompletion(user, cp).completed;
      cp.updatedAt = new Date().toISOString();
    }
  }

  db.persist();
  const updatedClientProfile =
    user.accountType === 'client'
      ? serializeClientProfile(
          db.state.clientProfiles.find((c) => c.userId === user.id),
          user
        )
      : null;

  res.json({
    user: sanitizeUser(user),
    clientProfile: updatedClientProfile,
    message: 'Account settings saved.',
  });
});

router.get('/admin-status', (_req, res) => {
  const envConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
  const claimed = Boolean(db.state.adminCredential);
  res.json({ envConfigured, claimed });
});

router.post('/admin-claim', authLimiter, (req, res) => {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    res.status(403).json({ error: 'Admin access is already configured. Please sign in directly.' });
    return;
  }
  if (db.state.adminCredential) {
    res.status(409).json({ error: 'Admin access has already been claimed. Please sign in with the claimed passcode.' });
    return;
  }

  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
  const confirmPasscode = typeof req.body?.confirmPasscode === 'string' ? req.body.confirmPasscode : '';
  if (passcode.length < 8) {
    res.status(400).json({ error: 'Admin passcode must be at least 8 characters long.' });
    return;
  }
  if (passcode !== confirmPasscode) {
    res.status(400).json({ error: 'Passcodes do not match.' });
    return;
  }

  db.state.adminCredential = {
    passwordHash: hashPassword(passcode),
    claimedAt: new Date().toISOString(),
  };
  db.addAuditLog('admin-root', 'admin@freelancehub.local', 'ADMIN_CLAIMED', 'admin', 'admin-root', 'First-run admin credential configured');
  db.persist();

  const token = signToken({ userId: 'admin-root', email: 'admin@freelancehub.local', accountType: 'admin' });
  res.status(201).json({
    token,
    user: {
      id: 'admin-root',
      fullName: 'Platform Administrator',
      email: 'admin@freelancehub.local',
      accountType: 'admin',
      emailVerified: true,
      status: 'active',
    },
  });
});

router.post('/admin-login', authLimiter, (req, res) => {
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
  if (!passcode) {
    res.status(400).json({ error: 'Admin passcode is required.' });
    return;
  }

  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (envPass) {
    const a = Buffer.from(passcode);
    const b = Buffer.from(envPass);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(401).json({ error: 'Invalid admin passcode.' });
      return;
    }
  } else if (db.state.adminCredential) {
    if (!verifyPassword(passcode, db.state.adminCredential.passwordHash)) {
      res.status(401).json({ error: 'Invalid admin passcode.' });
      return;
    }
  } else {
    res.status(400).json({ error: 'Admin access has not been initialized yet. Use the setup form first.' });
    return;
  }

  db.addAuditLog('admin-root', 'admin@freelancehub.local', 'ADMIN_LOGIN', 'admin', 'admin-root', 'Authenticated admin session');
  db.persist();

  const token = signToken({ userId: 'admin-root', email: 'admin@freelancehub.local', accountType: 'admin' });
  res.json({
    token,
    user: {
      id: 'admin-root',
      fullName: 'Platform Administrator',
      email: 'admin@freelancehub.local',
      accountType: 'admin',
      emailVerified: true,
      status: 'active',
    },
  });
});

export default router;
