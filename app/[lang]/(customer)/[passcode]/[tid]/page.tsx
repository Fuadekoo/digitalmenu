import { redirect } from "next/navigation";

export default async function TableIndex({
  params,
}: {
  params: Promise<{ lang: string; passcode: string; tid: string }>;
}) {
  const { lang, passcode, tid } = await params;
  redirect(`/${lang}/${passcode}/${tid}/home`);
}
