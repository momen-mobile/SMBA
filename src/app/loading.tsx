import { SmbaLoader } from "@/components/ui/SmbaLoader";

export default function GlobalLoading() {
  return (
    <div className="max-w-7xl mx-auto py-8">
      <SmbaLoader
        messageAr="جاري تجهيز الصفحة والبيانات..."
        messageEn="Preparing page & data..."
      />
    </div>
  );
}
