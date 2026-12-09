import { DpEditor } from '@/components/dp/dp-editor';

export default async function EditDpBannerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <DpEditor bannerId={id} />;
}
