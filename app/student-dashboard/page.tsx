import { StudentDashboardWorkspace } from "@/features/student-dashboard/components/student-dashboard-workspace";
import { WebPageStructuredData } from "@/components/cummon/structured-data";
import { getRequestLocale } from "@/lib/i18n/request";
import { pageMetadata } from "@/lib/seo/metadata";
import { getPageSocialPreview } from "@/lib/seo/tool-social-previews";
import { I18nNamespaces } from "@/lib/i18n/scope";

function getStudentDashboardCopy(locale: "en" | "id") {
  return {
    title:
      locale === "id"
        ? "Dashboard Mahasiswa: Jadwal, Tugas & Progres Akademik"
        : "Student Dashboard: Classes, Deadlines & GPA Progress",
    description:
      locale === "id"
        ? "Ringkasan akademik terpadu untuk mahasiswa: jadwal kuliah hari ini, prioritas tugas, tenggat ujian, dan progres SKS/IPK langsung di browser."
        : "Unified academic overview for students: today's classes, prioritized assignments, approaching exams, and GPA/credit progress locally in your browser.",
  };
}

export async function generateMetadata() {
  const { locale } = await getRequestLocale();
  const { title, description } = getStudentDashboardCopy(locale);

  return pageMetadata(
    title,
    description,
    "/student-dashboard",
    locale,
    true,
    getPageSocialPreview("student-dashboard", locale)
  );
}

export default async function StudentDashboardPage() {
  const { locale } = await getRequestLocale();
  const { title, description } = getStudentDashboardCopy(locale);
  return (
    <I18nNamespaces namespaces={["planner", "settings", "studentDashboard"]}>
      <WebPageStructuredData
        path="/student-dashboard"
        name={title}
        description={description}
      />
      <StudentDashboardWorkspace />
    </I18nNamespaces>
  );
}
