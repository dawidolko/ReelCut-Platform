/* Questions as native disclosure widgets, so they work without JavaScript. */
import { Icon } from '@/ui/Icon';

export function Faq({ items }: { items: [string, string][] }) {
  return (
    <div className="faq">
      {items.map(([question, answer]) => (
        <details key={question}>
          <summary><h3>{question}</h3><Icon name="plus" /></summary>
          <p>{answer}</p>
        </details>
      ))}
    </div>
  );
}

export const faqData = (items: [string, string][]) => ({ '@type': 'FAQPage', mainEntity: items.map(([name, text]) => ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } })) });
