import { StudentDashboardWorkspace } from "@/features/student-dashboard/components/student-dashboard-workspace";
import { getRequestLocale } from "@/lib/i18n/request";
import { pageMetadata } from "@/lib/seo/metadata";
import { I18nNamespaces } from "@/lib/i18n/scope";

export async function generateMetadata() {
  const { locale } = await getRequestLocale();
  const title =
    locale === "id"
      ? "Dashboard Mahasiswa — Jadwal, Tugas & Progres Akademik"
      : "Student Dashboard — Classes, Deadlines & Academic Progress";
  const description =
    locale === "id"
      ? "Ringkasan akademik terpadu untuk mahasiswa: jadwal kuliah hari ini, prioritas tugas, tenggat ujian, dan progres SKS/IPK langsung di browser."
      : "Unified academic overview for students: today's classes, prioritized assignments, approaching exams, and GPA/credit progress locally in your browser.";

  return pageMetadata(title, description, "/student-dashboard", locale);
}

export default function StudentDashboardPage() {
  return (
    <I18nNamespaces namespaces={["planner","settings","studentDashboard"]}>
      <StudentDashboardWorkspace />
    </I18nNamespaces>
  );
}
