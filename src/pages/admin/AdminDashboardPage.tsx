import {
  Activity,
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  FileText,
  GraduationCap,
  Image,
  LockKeyhole,
  MessageSquareQuote,
  Package,
  ShieldCheck,
  ShoppingBag,
  Star,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useAdminTrainingPrograms } from "../../features/admin/training/training.queries";

const operations = [
  {
    title: "Student registrations",
    description: "Review applications, student details and registration payment status.",
    href: "/admin/registrations",
    icon: Users,
    category: "Admissions",
  },
  {
    title: "Creative workspace",
    description: "Manage workshop bookings and verify their payment references.",
    href: "/admin/creative-workspace",
    icon: BookOpen,
    category: "Operations",
  },
  {
    title: "Souvenir management",
    description: "Manage products, enquiries, orders and payment verification.",
    href: "/admin/souvenirs",
    icon: ShoppingBag,
    category: "Operations",
  },
  {
    title: "Refund review",
    description: "Review refund cases and record administrative decisions.",
    href: "/admin/refund-review-cases",
    icon: CreditCard,
    category: "Finance",
  },
  {
    title: "Privacy requests",
    description: "Review and manage data-subject requests.",
    href: "/admin/privacy-requests",
    icon: LockKeyhole,
    category: "Governance",
  },
];

const management = [
  { title: "Training programmes", description: "Catalogue, programme visibility and Telegram onboarding.", href: "/admin/training", icon: GraduationCap },
  { title: "Certificates", description: "Review certificate submissions and issuance.", href: "/admin/certificates", icon: ClipboardCheck },
  { title: "Testimonials", description: "Moderate feedback before publication.", href: "/admin/testimonials", icon: MessageSquareQuote },
  { title: "Site content", description: "Manage public-facing academy content.", href: "/admin/content", icon: Image },
  { title: "Legal documents", description: "Maintain the academy's published legal documents.", href: "/admin/legal-documents", icon: FileText },
];

function SectionHeading({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-4">
      <h2 className="text-base font-semibold tracking-tight text-[var(--kpx-dark-charcoal)]">{title}</h2>
      <p className="mt-1 text-sm text-gray-500">{description}</p>
    </div>
  );
}

export default function AdminDashboardPage() {
  const query = useAdminTrainingPrograms();
  const programs = query.data ?? [];
  const activeCount = programs.filter((program: { active?: boolean }) => program.active).length;
  const featuredCount = programs.filter((program: { featured?: boolean }) => program.featured).length;

  const metrics = [
    { label: "Training programmes", value: programs.length, note: "In the programme catalogue", icon: GraduationCap },
    { label: "Active programmes", value: activeCount, note: "Visible to prospective students", icon: Activity },
    { label: "Featured programmes", value: featuredCount, note: "Highlighted on the website", icon: Star },
  ];

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-7 sm:px-6 sm:py-9 lg:px-9">
      <section className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--kpx-royal-blue)]">KPX Academy · Administration</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--kpx-dark-charcoal)] sm:text-3xl">Admin overview</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-500">
            Manage academy operations, review important work and access your administration tools.
          </p>
        </div>
        <Link to="/admin/training" className="inline-flex w-fit items-center gap-2 rounded-xl bg-[var(--kpx-royal-blue)] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:brightness-110">
          Manage programmes <ArrowRight size={16} />
        </Link>
      </section>

      <section aria-label="Programme summary" className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {metrics.map(({ label, value, note, icon: Icon }) => (
          <article key={label} className="rounded-2xl border border-[var(--color-border)] bg-white p-5 shadow-[0_2px_12px_rgba(16,24,40,0.035)] sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-gray-500">{label}</p>
                <p className="mt-3 text-3xl font-semibold tracking-tight text-[var(--kpx-dark-charcoal)]" aria-live="polite">
                  {query.isLoading ? "—" : query.isError ? "Unavailable" : value}
                </p>
              </div>
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--kpx-soft-blush)] text-[var(--kpx-deep-magenta)]">
                <Icon size={20} />
              </span>
            </div>
            <p className="mt-3 text-xs text-gray-500">{note}</p>
          </article>
        ))}
      </section>

      {query.isError && (
        <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Programme statistics could not be loaded. Other administration sections remain available.
        </p>
      )}

      <section className="mt-9">
        <SectionHeading title="Operational workspaces" description="Open the area responsible for each day-to-day administrative workflow." />
        <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {operations.map(({ title, description, href, icon: Icon, category }) => (
            <Link key={href} to={href} className="group flex min-h-36 gap-4 rounded-2xl border border-[var(--color-border)] bg-white p-5 transition hover:-translate-y-0.5 hover:border-[var(--kpx-royal-blue)] hover:shadow-[var(--shadow-sm)]">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-50 text-[var(--kpx-royal-blue)]"><Icon size={20} /></span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[var(--kpx-dark-charcoal)] group-hover:text-[var(--kpx-royal-blue)]">{title}</span>
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-500">{category}</span>
                </span>
                <span className="mt-2 block text-sm leading-6 text-gray-500">{description}</span>
                <span className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--kpx-royal-blue)]">Open workspace <ArrowRight size={13} className="transition group-hover:translate-x-1" /></span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-9">
        <SectionHeading title="Academy management" description="Maintain programmes, certificates and the public academy experience." />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {management.map(({ title, description, href, icon: Icon }) => (
            <Link key={href} to={href} className="flex items-center gap-3 rounded-xl border border-[var(--color-border)] bg-white p-4 transition hover:border-[var(--kpx-royal-blue)] hover:bg-blue-50/30">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-[var(--kpx-soft-blush)] text-[var(--kpx-deep-magenta)]"><Icon size={18} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-[var(--kpx-dark-charcoal)]">{title}</span>
                <span className="mt-1 block text-xs leading-5 text-gray-500">{description}</span>
              </span>
              <ArrowRight size={15} className="shrink-0 text-gray-400" />
            </Link>
          ))}
        </div>
      </section>

      <section className="mt-9 rounded-2xl border border-[var(--color-border)] bg-white p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700"><ShieldCheck size={19} /></span>
          <div>
            <h2 className="text-sm font-semibold text-[var(--kpx-dark-charcoal)]">Operational integrity</h2>
            <p className="mt-1 text-sm leading-6 text-gray-500">
              Payment verification, refund decisions, privacy fulfilment and email operations remain in their dedicated workflows. This overview does not infer queue counts or mark services healthy without authoritative data.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
