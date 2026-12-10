/**
 * Demo resume used by the landing page showcase (non-editable).
 * All content is fictional sample data.
 */

import { createEmptyDoc, type ResumeDoc } from "./model";

export function createDemoDoc(): ResumeDoc {
  const doc = createEmptyDoc("Demo resume");
  doc.basics = {
    fullName: "Alex Morgan",
    headline: "Senior Software Engineer · Distributed Systems",
    email: "alex.morgan@example.com",
    phone: "+1 (415) 555-0132",
    city: "San Francisco",
    country: "USA",
    address: "",
  };
  doc.summary =
    "Software engineer with 7+ years building high-throughput services and developer platforms. Led migration of a monolith to event-driven microservices cutting p95 latency by 43%. Comfortable owning systems end-to-end — from design docs to on-call.";
  doc.experience = [
    {
      id: "e1",
      company: "Northwind Labs",
      title: "Senior Software Engineer",
      employmentType: "Full-time",
      location: "San Francisco, CA",
      startDate: "Mar 2022",
      endDate: "",
      current: true,
      responsibilities: [
        "Lead a platform team of 5 delivering internal developer tooling used by 400+ engineers.",
        "Design event-driven services handling 2.1B requests/month on Kubernetes.",
      ],
      achievements: [
        "Reduced CI pipeline duration by 43% through build caching and test partitioning.",
        "Drove adoption of OpenTelemetry across 60 services, cutting mean time to detection by 30%.",
      ],
    },
    {
      id: "e2",
      company: "Brightside Systems",
      title: "Software Engineer",
      employmentType: "Full-time",
      location: "Austin, TX",
      startDate: "Jun 2019",
      endDate: "Feb 2022",
      current: false,
      responsibilities: [
        "Built billing and usage-metering services in Go and PostgreSQL.",
        "Owned REST and gRPC APIs serving the company's mobile and web clients.",
      ],
      achievements: [
        "Automated invoice reconciliation, saving ~12 finance hours per week.",
      ],
    },
  ];
  doc.education = [
    {
      id: "d1",
      institution: "University of Texas at Austin",
      degree: "B.S.",
      field: "Computer Science",
      location: "Austin, TX",
      startDate: "2015",
      graduationDate: "2019",
      grade: "3.8 GPA",
      additional: "Dean's List (6 semesters)",
    },
  ];
  doc.skills = [
    { id: "s1", name: "Languages", items: ["TypeScript", "Go", "Python", "SQL"] },
    { id: "s2", name: "Platform", items: ["Kubernetes", "Kafka", "PostgreSQL", "Redis", "AWS"] },
    { id: "s3", name: "Practices", items: ["Observability", "CI/CD", "Incident response", "Mentoring"] },
  ];
  doc.projects = [
    {
      id: "p1",
      name: "OpenMeter Cloud",
      description: "Open-source usage-metering library with 2.4k GitHub stars.",
      technologies: "Go, ClickHouse, Kubernetes",
      role: "Maintainer",
      url: "",
      repoUrl: "https://github.com/alexmorgan/openmeter",
      contributions: ["Designed the streaming aggregation engine", "Reviewed 180+ community PRs"],
    },
  ];
  doc.certifications = [
    {
      id: "c1",
      name: "AWS Certified Solutions Architect – Associate",
      issuer: "Amazon Web Services",
      issueDate: "2023",
      expirationDate: "",
      credentialId: "",
      credentialUrl: "",
    },
  ];
  doc.profileLinks = [
    { id: "l1", platform: "linkedin", label: "LinkedIn", url: "https://linkedin.com/in/alexmorgan", visible: true },
    { id: "l2", platform: "github", label: "GitHub", url: "https://github.com/alexmorgan", visible: true },
    { id: "l3", platform: "website", label: "alexmorgan.dev", url: "https://alexmorgan.dev", visible: true },
  ];
  return doc;
}
