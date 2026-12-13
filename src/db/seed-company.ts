import { db, company } from "@/db";

export async function ensureCompanySeeded() {
  // Seeding is an operator action, never something a request can trigger.
  // SMBA_ALLOW_SEED must be "true" (set only in demo/dev environments).
  if (process.env.SMBA_ALLOW_SEED !== "true") return;

  const existing = await db.select().from(company).limit(1);
  if (existing.length > 0) {
    return existing[0];
  }

  const [inserted] = await db
    .insert(company)
    .values({
      nameAr: "شركة صهيب الحافظ وشركاه للمقاولات",
      nameEn: "Souhaib Alhafez Co. & Partners for Contracting",
      aboutAr:
        "شركة صهيب الحافظ وشركاه للمقاولات (SMBA) هي شركة مقاولات عامة سعودية مصنفة بالدرجة الثانية، متخصصة في مشاريع المباني، الصيانة، التشطيبات المعمارية، والأعمال الكهروميكانيكية والبنية التحتية في مختلف مناطق المملكة.",
      aboutEn:
        "Souhaib Alhafez Co. & Partners for Contracting (SMBA) is a Saudi Grade-2 classified general contracting firm specializing in buildings, maintenance, architectural finishing, MEP, and infrastructure projects across Saudi Arabia.",
      specializationAr: "المقاولات العامة – المباني، الصيانة، التشطيبات، والأعمال الكهروميكانيكية (MEP)",
      specializationEn: "General contracting – buildings, maintenance, finishing, MEP",
      hqAr: "الرياض – حي الملز",
      hqEn: "Riyadh – Al-Malaz",
      website: "https://www.smba.sa",
      phone: "+966 11 492 7871",
      email: "info@smba.sa",
      crNumber: "1010000000",
      vatNumber: "300000000000003",
      foundedYear: 2012,
      employeesRange: "35–40",
      classification: "الدرجة الثانية – هيئة المقاولين السعوديين",
      logoUrl: "/brand/logo.png",
      coverUrl: "/brand/cover.jpg",
    })
    .returning();

  return inserted;
}
