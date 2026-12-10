import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  LayoutDashboard,
  Briefcase,
  FolderKanban,
  UserCircle,
  UserCog,
  Layers,
  CheckSquare,
  Bot,
  MessageSquare,
  Bell,
  Settings,
  HelpCircle,
  Shield,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  ChevronDown,
  Linkedin,
  Github,
  Facebook,
  MessageCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { InstallAppButton } from './InstallAppButton';

const EASE_OUT = [0.16, 1, 0.3, 1] as const;

// Owner contact links. The WhatsApp number is in international format (no leading 0).
const WHATSAPP_URL =
  'https://wa.me/923258110049?text=Hi%20Huzaifa%2C%20I%20want%20to%20talk%20about%20FreelanceHub.';
const FACEBOOK_URL = 'https://www.facebook.com/share/1A4jmoGXe6/';

function WhatsAppChatButton() {
  return (
    <a
      href={WHATSAPP_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 h-12 rounded-full bg-[#25D366] text-white text-sm font-semibold shadow-lg hover:bg-[#1EBE57] transition-colors"
    >
      <MessageCircle className="w-5 h-5" aria-hidden="true" />
      <span className="hidden sm:inline">WhatsApp</span>
    </a>
  );
}

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [assessMenuOpen, setAssessMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const assessMenuRef = useRef<HTMLDivElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setAssessMenuOpen(false);
    setAccountMenuOpen(false);
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (assessMenuRef.current && !assessMenuRef.current.contains(target)) {
        setAssessMenuOpen(false);
      }
      if (accountMenuRef.current && !accountMenuRef.current.contains(target)) {
        setAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAssessMenuOpen(false);
        setAccountMenuOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const dashboardPath =
    user?.accountType === 'admin'
      ? '/admin'
      : user?.accountType === 'client'
        ? '/client/dashboard'
        : user?.accountType === 'freelancer'
          ? '/freelancer/dashboard'
          : '/signup';

  const isAssessmentRoute =
    location.pathname.startsWith('/assessments') || location.pathname.startsWith('/ai-interview');

  const handleLogout = () => {
    setAccountMenuOpen(false);
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-neutral-900">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-neutral-200">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="font-display text-xl font-bold tracking-tight text-neutral-900 whitespace-nowrap shrink-0 transition-opacity hover:opacity-85"
          >
            Freelance<span className="text-purple-700">Hub</span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-neutral-600">
            <NavLink
              to="/projects"
              className={({ isActive }) =>
                `relative py-1 hover:text-neutral-900 transition-colors whitespace-nowrap shrink-0 ${
                  isActive ? 'text-purple-700 font-semibold' : ''
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span>Browse Projects</span>
                  {isActive && (
                    <motion.span
                      layoutId="public-nav-underline"
                      className="absolute left-0 right-0 -bottom-1 h-0.5 bg-purple-700 rounded-full"
                      transition={{ duration: 0.22, ease: EASE_OUT }}
                    />
                  )}
                </>
              )}
            </NavLink>

            <NavLink
              to="/freelancers"
              end
              className={({ isActive }) =>
                `relative py-1 hover:text-neutral-900 transition-colors whitespace-nowrap shrink-0 ${
                  isActive ? 'text-purple-700 font-semibold' : ''
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span>Find Talent</span>
                  {isActive && (
                    <motion.span
                      layoutId="public-nav-underline"
                      className="absolute left-0 right-0 -bottom-1 h-0.5 bg-purple-700 rounded-full"
                      transition={{ duration: 0.22, ease: EASE_OUT }}
                    />
                  )}
                </>
              )}
            </NavLink>

            {/* Assessments Dropdown Menu */}
            <div ref={assessMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setAssessMenuOpen((o) => !o)}
                aria-expanded={assessMenuOpen}
                aria-haspopup="menu"
                className={`relative py-1 inline-flex items-center gap-1 hover:text-neutral-900 transition-colors whitespace-nowrap shrink-0 ${
                  isAssessmentRoute ? 'text-purple-700 font-semibold' : ''
                }`}
              >
                <span>Assessments</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    assessMenuOpen ? 'rotate-180 text-purple-700' : ''
                  }`}
                />
                {isAssessmentRoute && (
                  <motion.span
                    layoutId="public-nav-underline"
                    className="absolute left-0 right-0 -bottom-1 h-0.5 bg-purple-700 rounded-full"
                    transition={{ duration: 0.22, ease: EASE_OUT }}
                  />
                )}
              </button>

              <AnimatePresence>
                {assessMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.97 }}
                    transition={{ duration: 0.16, ease: EASE_OUT }}
                    role="menu"
                    className="absolute left-0 mt-2.5 w-64 bg-white border border-neutral-200 rounded-xl shadow-lg p-1.5 z-50"
                  >
                    <Link
                      to="/assessments"
                      role="menuitem"
                      onClick={() => setAssessMenuOpen(false)}
                      className="block px-3.5 py-2.5 rounded-lg hover:bg-purple-50 transition-colors"
                    >
                      <span className="block text-sm font-semibold text-neutral-900">Skills Assessment</span>
                      <span className="block text-xs text-neutral-500 mt-0.5">Coding, debugging & practical tasks</span>
                    </Link>
                    <Link
                      to="/ai-interview"
                      role="menuitem"
                      onClick={() => setAssessMenuOpen(false)}
                      className="block px-3.5 py-2.5 rounded-lg hover:bg-purple-50 transition-colors"
                    >
                      <span className="block text-sm font-semibold text-neutral-900">AI Interview</span>
                      <span className="block text-xs text-neutral-500 mt-0.5">Structured technical evaluation</span>
                    </Link>
                    <Link
                      to="/about"
                      role="menuitem"
                      onClick={() => setAssessMenuOpen(false)}
                      className="block px-3.5 py-2.5 rounded-lg hover:bg-purple-50 transition-colors"
                    >
                      <span className="block text-sm font-semibold text-neutral-900">Evaluation Standards</span>
                      <span className="block text-xs text-neutral-500 mt-0.5">How talent is scored fairly</span>
                    </Link>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <NavLink
              to="/about"
              className={({ isActive }) =>
                `relative py-1 hover:text-neutral-900 transition-colors whitespace-nowrap shrink-0 ${
                  isActive ? 'text-purple-700 font-semibold' : ''
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span>About Us</span>
                  {isActive && (
                    <motion.span
                      layoutId="public-nav-underline"
                      className="absolute left-0 right-0 -bottom-1 h-0.5 bg-purple-700 rounded-full"
                      transition={{ duration: 0.22, ease: EASE_OUT }}
                    />
                  )}
                </>
              )}
            </NavLink>

            <NavLink
              to="/support"
              className={({ isActive }) =>
                `relative py-1 hover:text-neutral-900 transition-colors whitespace-nowrap shrink-0 ${
                  isActive ? 'text-purple-700 font-semibold' : ''
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span>Support</span>
                  {isActive && (
                    <motion.span
                      layoutId="public-nav-underline"
                      className="absolute left-0 right-0 -bottom-1 h-0.5 bg-purple-700 rounded-full"
                      transition={{ duration: 0.22, ease: EASE_OUT }}
                    />
                  )}
                </>
              )}
            </NavLink>
          </nav>

          <div className="hidden md:flex items-center gap-3 shrink-0">
            <InstallAppButton />
            {!user ? (
              <>
                <Link
                  to="/login"
                  className="text-sm font-medium text-neutral-700 hover:text-purple-700 transition-colors whitespace-nowrap shrink-0 px-2 py-1"
                >
                  Log In
                </Link>
                <Link
                  to={dashboardPath}
                  className="fh-btn px-4 py-2 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800 whitespace-nowrap shrink-0"
                >
                  Get Started
                </Link>
              </>
            ) : (
              <>
                <div ref={accountMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setAccountMenuOpen((o) => !o)}
                    aria-expanded={accountMenuOpen}
                    aria-haspopup="menu"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-neutral-700 border border-neutral-200 rounded-lg hover:border-purple-300 hover:text-neutral-900 transition-colors whitespace-nowrap"
                  >
                    <span className="max-w-[140px] truncate">{user.fullName}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        accountMenuOpen ? 'rotate-180 text-purple-700' : ''
                      }`}
                    />
                  </button>

                  <AnimatePresence>
                    {accountMenuOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 4, scale: 0.97 }}
                        transition={{ duration: 0.16, ease: EASE_OUT }}
                        role="menu"
                        className="absolute right-0 mt-2 w-52 bg-white border border-neutral-200 rounded-xl shadow-lg p-1.5 z-50"
                      >
                        <Link
                          to={dashboardPath}
                          role="menuitem"
                          className="block px-3 py-2 text-sm font-medium text-neutral-800 rounded-lg hover:bg-purple-50 hover:text-purple-800 transition-colors"
                        >
                          Dashboard
                        </Link>
                        {user.accountType !== 'admin' && (
                          <>
                            <Link
                              to="/my-projects"
                              role="menuitem"
                              className="block px-3 py-2 text-sm text-neutral-700 rounded-lg hover:bg-neutral-50 transition-colors"
                            >
                              My Projects
                            </Link>
                            <Link
                              to="/messages"
                              role="menuitem"
                              className="block px-3 py-2 text-sm text-neutral-700 rounded-lg hover:bg-neutral-50 transition-colors"
                            >
                              Messages
                            </Link>
                            <Link
                              to="/notifications"
                              role="menuitem"
                              className="block px-3 py-2 text-sm text-neutral-700 rounded-lg hover:bg-neutral-50 transition-colors"
                            >
                              Notifications
                            </Link>
                            <Link
                              to="/settings"
                              role="menuitem"
                              className="block px-3 py-2 text-sm text-neutral-700 rounded-lg hover:bg-neutral-50 transition-colors"
                            >
                              Settings
                            </Link>
                          </>
                        )}
                        <div className="my-1 border-t border-neutral-100" />
                        <button
                          type="button"
                          role="menuitem"
                          onClick={handleLogout}
                          className="w-full text-left px-3 py-2 text-sm font-medium text-red-700 rounded-lg hover:bg-red-50 transition-colors"
                        >
                          Log Out
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <Link
                  to={dashboardPath}
                  className="fh-btn px-4 py-2 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800 whitespace-nowrap shrink-0"
                >
                  Open Dashboard
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="md:hidden p-2 text-neutral-700 hover:text-neutral-900 transition-colors"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: EASE_OUT }}
              className="md:hidden overflow-hidden border-t border-neutral-200 bg-white"
            >
              <div className="px-6 py-4 flex flex-col gap-3">
                <Link to="/projects" onClick={() => setMobileOpen(false)} className="py-1.5 text-sm font-medium text-neutral-800 hover:text-purple-700 transition-colors">
                  Browse Projects
                </Link>
                <Link to="/freelancers" onClick={() => setMobileOpen(false)} className="py-1.5 text-sm font-medium text-neutral-800 hover:text-purple-700 transition-colors">
                  Find Talent
                </Link>
                <Link to="/assessments" onClick={() => setMobileOpen(false)} className="py-1.5 text-sm font-medium text-neutral-800 hover:text-purple-700 transition-colors">
                  Skills Assessment
                </Link>
                <Link to="/ai-interview" onClick={() => setMobileOpen(false)} className="py-1.5 text-sm font-medium text-neutral-800 hover:text-purple-700 transition-colors">
                  AI Interview
                </Link>
                <Link to="/about" onClick={() => setMobileOpen(false)} className="py-1.5 text-sm font-medium text-neutral-800 hover:text-purple-700 transition-colors">
                  About Us
                </Link>
                <Link to="/support" onClick={() => setMobileOpen(false)} className="py-1.5 text-sm font-medium text-neutral-800 hover:text-purple-700 transition-colors">
                  Help & Support
                </Link>
                <InstallAppButton mobile onNavigate={() => setMobileOpen(false)} />
                {!user ? (
                  <div className="pt-2 flex items-center gap-3 border-t border-neutral-100">
                    <Link to="/login" onClick={() => setMobileOpen(false)} className="fh-btn px-4 py-2 text-sm font-medium border border-neutral-300 rounded-lg">
                      Log In
                    </Link>
                    <Link to="/signup" onClick={() => setMobileOpen(false)} className="fh-btn px-4 py-2 text-sm font-semibold text-white bg-purple-700 rounded-lg">
                      Sign Up
                    </Link>
                  </div>
                ) : (
                  <Link to={dashboardPath} onClick={() => setMobileOpen(false)} className="fh-btn px-4 py-2 text-center text-sm font-semibold text-white bg-purple-700 rounded-lg">
                    Open Dashboard
                  </Link>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-1">
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: EASE_OUT }}
        >
          {children}
        </motion.div>
      </main>

      <footer className="border-t border-neutral-200 bg-neutral-50">
        <div className="max-w-7xl mx-auto px-6 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-1">
            <Link to="/" className="font-display text-lg font-bold text-neutral-900">
              Freelance<span className="text-purple-700">Hub</span>
            </Link>
            <p className="mt-3 text-sm text-neutral-600 leading-relaxed">
              A merit-driven marketplace connecting clients with freelancers evaluated by practical assessments, verified portfolios, and completed delivery.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a
                href="https://www.linkedin.com/in/huzaifa-tajammul-36639a385/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Huzaifa Tajammul on LinkedIn"
                className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-neutral-300 text-neutral-600 hover:text-white hover:bg-[#0A66C2] hover:border-[#0A66C2] transition-colors"
              >
                <Linkedin className="w-5 h-5" aria-hidden="true" />
              </a>
              <a
                href="https://github.com/huzaifatajammul7-byte"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Huzaifa Tajammul on GitHub"
                className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-neutral-300 text-neutral-600 hover:text-white hover:bg-[#0A66C2] hover:border-[#0A66C2] transition-colors"
              >
                <Github className="w-5 h-5" aria-hidden="true" />
              </a>
              <a
                href="https://wa.me/923258110049?text=Hi%20Huzaifa%2C%20I%20want%20to%20talk%20about%20FreelanceHub."
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Message Huzaifa Tajammul on WhatsApp"
                className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-neutral-300 text-neutral-600 hover:text-white hover:bg-[#25D366] hover:border-[#25D366] transition-colors"
              >
                <MessageCircle className="w-5 h-5" aria-hidden="true" />
              </a>
              <a
                href={FACEBOOK_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Huzaifa Tajammul on Facebook"
                className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-neutral-300 text-neutral-600 hover:text-white hover:bg-[#1877F2] hover:border-[#1877F2] transition-colors"
              >
                <Facebook className="w-5 h-5" aria-hidden="true" />
              </a>
            </div>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-neutral-900 mb-3">Marketplace</h3>
            <ul className="space-y-2 text-sm text-neutral-600">
              <li><Link to="/projects" className="hover:text-purple-700 transition-colors">Browse Projects</Link></li>
              <li><Link to="/assessments" className="hover:text-purple-700 transition-colors">Skills Assessment</Link></li>
              <li><Link to="/ai-interview" className="hover:text-purple-700 transition-colors">AI Interview</Link></li>
              <li><Link to="/about" className="hover:text-purple-700 transition-colors">Evaluation Standards</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-neutral-900 mb-3">Accounts</h3>
            <ul className="space-y-2 text-sm text-neutral-600">
              <li><Link to="/signup" className="hover:text-purple-700 transition-colors">Create Account</Link></li>
              <li><Link to="/login" className="hover:text-purple-700 transition-colors">Member Login</Link></li>
              <li><Link to="/freelancer/dashboard" className="hover:text-purple-700 transition-colors">Freelancer Workspace</Link></li>
              <li><Link to="/client/dashboard" className="hover:text-purple-700 transition-colors">Client Workspace</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-neutral-900 mb-3">Governance & Help</h3>
            <ul className="space-y-2 text-sm text-neutral-600">
              <li><Link to="/support" className="hover:text-purple-700 transition-colors">Help & Support</Link></li>
              <li><Link to="/settings" className="hover:text-purple-700 transition-colors">Account Settings</Link></li>
              <li><Link to="/about" className="hover:text-purple-700 transition-colors">Verification Standards</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-neutral-200">
          <div className="max-w-7xl mx-auto px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-neutral-500">
            <span>© 2026 FreelanceHub. Fair opportunities grounded in verified work.</span>
            <span>Verified talent profiles, moderated project briefs, and transparent delivery.</span>
          </div>
        </div>
      </footer>
      <WhatsAppChatButton />
    </div>
  );
}

interface WorkspaceLayoutProps {
  title: string;
  breadcrumb?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}

export function WorkspaceLayout({ title, breadcrumb, action, children }: WorkspaceLayoutProps) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const freelancerNav = [
    { to: '/freelancer/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/onboarding', label: 'Verification', icon: ShieldCheck },
    { to: '/projects', label: 'Browse Projects', icon: Briefcase },
    { to: '/my-projects', label: 'My Projects', icon: FolderKanban },
    { to: user ? `/freelancers/${user.id}` : '/login', label: 'Public Profile', icon: UserCircle },
    { to: '/profile/edit', label: 'Edit Profile', icon: UserCog },
    { to: '/portfolio', label: 'Portfolio', icon: Layers },
    { to: '/assessments', label: 'Skills Assessment', icon: CheckSquare },
    { to: '/ai-interview', label: 'AI Interview', icon: Bot },
    { to: '/messages', label: 'Messages', icon: MessageSquare },
    { to: '/notifications', label: 'Notifications', icon: Bell },
    { to: '/settings', label: 'Settings', icon: Settings },
    { to: '/support', label: 'Help & Support', icon: HelpCircle },
  ];

  const clientNav = [
    { to: '/client/dashboard', label: 'Client Dashboard', icon: LayoutDashboard },
    { to: '/my-projects', label: 'My Projects', icon: FolderKanban },
    { to: '/projects', label: 'Browse Marketplace', icon: Briefcase },
    { to: '/freelancers', label: 'Find Talent', icon: UserCircle },
    { to: '/messages', label: 'Messages', icon: MessageSquare },
    { to: '/notifications', label: 'Notifications', icon: Bell },
    { to: '/settings', label: 'Settings', icon: Settings },
    { to: '/support', label: 'Help & Support', icon: HelpCircle },
  ];

  const adminNav = [
    { to: '/admin', label: 'Admin Console', icon: Shield },
    { to: '/projects', label: 'Public Projects', icon: Briefcase },
    { to: '/support', label: 'Support Queue', icon: HelpCircle },
  ];

  const navItems =
    user?.accountType === 'admin'
      ? adminNav
      : user?.accountType === 'client'
        ? clientNav
        : freelancerNav;

  return (
    <div className="min-h-screen flex bg-neutral-50 text-neutral-900">
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-white border-r border-neutral-200 flex flex-col transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-6 flex items-center justify-between border-b border-neutral-200">
          <Link to="/" className="font-display text-lg font-bold text-neutral-900 whitespace-nowrap transition-opacity hover:opacity-85">
            Freelance<span className="text-purple-700">Hub</span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 text-neutral-500 hover:text-neutral-900 transition-colors"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `relative flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors duration-150 whitespace-nowrap ${
                    isActive
                      ? 'text-purple-800 font-semibold'
                      : 'text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="workspace-nav-active"
                        className="absolute inset-0 rounded-lg bg-purple-50 border-l-2 border-purple-700"
                        transition={{ duration: 0.2, ease: EASE_OUT }}
                      />
                    )}
                    <Icon className="w-4 h-4 shrink-0 relative z-10" />
                    <span className="truncate relative z-10">{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-neutral-200">
          {user ? (
            <div className="flex flex-col gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-neutral-900 truncate">{user.fullName}</p>
                <p className="text-xs text-neutral-500 capitalize truncate">{user.accountType} Account</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="fh-btn w-full flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50"
              >
                <LogOut className="w-4 h-4" />
                <span>Log Out</span>
              </button>
              <InstallAppButton />
            </div>
          ) : (
            <Link
              to="/login"
              className="fh-btn block w-full text-center px-3 py-2 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800"
            >
              Log In
            </Link>
          )}
        </div>
      </aside>

      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-30 bg-black/30 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-neutral-200 px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 text-neutral-700 hover:text-neutral-900 transition-colors"
              aria-label="Open sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              {breadcrumb && (
                <p className="text-xs text-neutral-500 truncate">{breadcrumb}</p>
              )}
              <h1 className="font-display text-lg font-bold text-neutral-900 truncate">{title}</h1>
            </div>
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>

        <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: EASE_OUT }}
          >
            {children}
          </motion.div>
        </main>
      </div>
      <WhatsAppChatButton />
    </div>
  );
}
