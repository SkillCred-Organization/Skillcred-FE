import { useState } from "react";
import { Plus, Minus } from "lucide-react";

const faqs = [
  { q: "Is SkillCred free?", a: "Yes. Anyone can create a profile and take skill tests for free." },
  { q: "How does verification work?", a: "Take a practical test for a skill. A SkillCred reviewer checks your submission against a clear rubric. Passing earns that skill a Verified badge." },
  { q: "What if I don’t pass a test?", a: "Your skill stays self-reported. Use the reviewer’s feedback to improve and try again when you’re ready." },
  { q: "Who can see my profile?", a: "Anyone with your link. You choose what to share and can update it at any time." },
];

export default function FAQ() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section id="faq" className="faq-section" aria-labelledby="faq-title">
      <div className="landing-container faq-layout">
        <div className="faq-intro">
          <p className="landing-eyebrow">FAQ</p>
          <h2 id="faq-title" className="landing-heading">Frequently asked questions</h2>
          <p className="landing-description">
            Can’t find what you need? Email <a href="mailto:hello@skillcred.app">hello@skillcred.app.</a>
          </p>
        </div>
        <div className="faq-list">
          {faqs.map(({ q, a }, index) => {
            const isOpen = open === index;
            return (
              <div key={q} className={`faq-item${isOpen ? " is-open" : ""}`}>
                <h3>
                  <button
                    id={`faq-question-${index}`}
                    type="button"
                    onClick={() => setOpen(isOpen ? null : index)}
                    aria-expanded={isOpen}
                    aria-controls={`faq-answer-${index}`}
                  >
                    {q}
                    <span className="faq-toggle" aria-hidden="true">
                      {isOpen ? <Minus /> : <Plus />}
                    </span>
                  </button>
                </h3>
                <div
                  id={`faq-answer-${index}`}
                  role="region"
                  aria-labelledby={`faq-question-${index}`}
                  hidden={!isOpen}
                >
                  <p>{a}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
