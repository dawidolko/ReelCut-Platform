/* The English guide pages, one per job. */
import { notFound } from 'next/navigation';
import { JobPage } from '@/components/JobPage';
import { JOBS } from '@/content/jobs';
import { JOB_IDS, JOB_ROUTES, jobBySlug, jobPath } from '@/content/routes';
import { pageMetadata } from '@/app/seo';

type Props = { params: Promise<{ job: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return JOB_IDS.map((id) => ({ job: JOB_ROUTES[id].slug.en }));
}

export async function generateMetadata({ params }: Props) {
  const id = jobBySlug('en', (await params).job);
  if (!id) return {};
  const { title, description } = JOBS.en[id];
  return pageMetadata({ locale: 'en', title, description, paths: { en: jobPath('en', id), pl: jobPath('pl', id) }, card: id });
}

export default async function Page({ params }: Props) {
  const id = jobBySlug('en', (await params).job);
  if (!id) notFound();
  return <JobPage locale="en" id={id} />;
}
