import { Link } from 'react-router-dom';
import { PublicLayout } from '../components/Layout';
import { FadeInView, StaggerGrid, StaggerCard } from '../components/MotionPrimitives';

export function AboutPage() {
  const criteria = [
    {
      num: '01.',
      title: 'Actual Skills & Practical Tasks',
      desc: 'Every freelancer can demonstrate hands-on engineering, design, or analytical ability through scenario-based coding and practical tasks.',
    },
    {
      num: '02.',
      title: 'Portfolio & Work Samples',
      desc: 'Projects include live links, code repositories, deliverables, and visual case studies so clients inspect real craft rather than claims.',
    },
    {
      num: '03.',
      title: 'Verified Experience & Education',
      desc: 'Work history, uploaded CVs, and formal training are presented transparently without fabricating credentials.',
    },
    {
      num: '04.',
      title: 'AI Skill Assessment & Interview',
      desc: 'Structured AI-assisted assessments and technical interviews evaluate reasoning and communication—supporting, never replacing, human judgment.',
    },
    {
      num: '05.',
      title: 'Completed Project Integrity',
      desc: 'Only contracts legitimately awarded on FreelanceHub and marked complete by the client count toward a freelancer’s completed project history.',
    },
    {
      num: '06.',
      title: 'Moderated Marketplace Trust',
      desc: 'Admin review gates every new client project before it goes public, preventing spam, vague briefs, and predatory budgets.',
    },
  ];

  return (
    <PublicLayout>
      <section className="max-w-5xl mx-auto px-6 py-16">
        <FadeInView onMount y={12}>
          <p className="text-sm font-semibold text-purple-700 mb-2">About FreelanceHub</p>
          <h1 className="font-display text-4xl font-bold text-neutral-900">
            Built to give beginners and experienced freelancers a fair marketplace.
          </h1>
          <p className="mt-4 text-base text-neutral-600 leading-relaxed max-w-3xl">
            Traditional freelancing platforms trap talented newcomers in a cold-start loop: no reviews means no visibility, regardless of real capability. FreelanceHub changes the signal by combining skill assessments, portfolio evidence, structured interviews, and verified project delivery.
          </p>
        </FadeInView>

        <StaggerGrid className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6">
          {criteria.map((c) => (
            <StaggerCard key={c.num} hoverLift className="fh-card-hover p-6 border border-neutral-200 rounded-xl bg-white">
              <p className="text-sm font-semibold text-purple-700">{c.num}</p>
              <h2 className="mt-1 font-display text-lg font-bold text-neutral-900">{c.title}</h2>
              <p className="mt-2 text-sm text-neutral-600 leading-relaxed">{c.desc}</p>
            </StaggerCard>
          ))}
        </StaggerGrid>

        <FadeInView className="mt-12 p-8 border border-neutral-200 rounded-xl bg-neutral-50">
          <h2 className="font-display text-2xl font-bold text-neutral-900">End-to-End Project Workflow</h2>
          <p className="mt-2 text-sm text-neutral-600">
            Every contract follows an auditable workflow from submission to verified completion:
          </p>
          <StaggerGrid className="mt-6 grid grid-cols-1 sm:grid-cols-4 gap-4 text-sm">
            <StaggerCard hoverLift className="fh-card-hover p-4 bg-white border border-neutral-200 rounded-lg">
              <span className="font-mono text-xs font-semibold text-purple-700">Step 1</span>
              <p className="font-semibold text-neutral-900 mt-1">Client Submits Brief</p>
              <p className="text-xs text-neutral-600 mt-1">Defines deliverables, required skills, budget, and deadline.</p>
            </StaggerCard>
            <StaggerCard hoverLift className="fh-card-hover p-4 bg-white border border-neutral-200 rounded-lg">
              <span className="font-mono text-xs font-semibold text-purple-700">Step 2</span>
              <p className="font-semibold text-neutral-900 mt-1">Admin Approves</p>
              <p className="text-xs text-neutral-600 mt-1">Verified projects publish to the open marketplace.</p>
            </StaggerCard>
            <StaggerCard hoverLift className="fh-card-hover p-4 bg-white border border-neutral-200 rounded-lg">
              <span className="font-mono text-xs font-semibold text-purple-700">Step 3</span>
              <p className="font-semibold text-neutral-900 mt-1">Compare & Award</p>
              <p className="text-xs text-neutral-600 mt-1">Clients compare proposals side-by-side on merit and award.</p>
            </StaggerCard>
            <StaggerCard hoverLift className="fh-card-hover p-4 bg-white border border-neutral-200 rounded-lg">
              <span className="font-mono text-xs font-semibold text-purple-700">Step 4</span>
              <p className="font-semibold text-neutral-900 mt-1">Complete & Review</p>
              <p className="text-xs text-neutral-600 mt-1">Verified completion updates project count and unlocks review.</p>
            </StaggerCard>
          </StaggerGrid>
        </FadeInView>

        <div className="mt-10 flex flex-wrap gap-4">
          <Link
            to="/signup"
            className="fh-btn px-5 py-3 text-sm font-semibold text-white bg-purple-700 rounded-lg hover:bg-purple-800"
          >
            Join FreelanceHub
          </Link>
          <Link
            to="/projects"
            className="fh-btn px-5 py-3 text-sm font-semibold text-neutral-900 border border-neutral-300 rounded-lg hover:bg-neutral-50"
          >
            Browse Approved Projects
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
