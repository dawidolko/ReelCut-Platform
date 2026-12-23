/* The editor at /pl/edytor/. */
import { EditorPage, editorMetadata } from '@/editor/EditorPage';

export const metadata = editorMetadata('pl');

export default function Page() {
  return <EditorPage locale="pl" />;
}
