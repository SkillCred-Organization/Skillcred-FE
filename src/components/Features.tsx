import { Folder, Award, Star, GraduationCap } from "lucide-react";

const items = [
  { title: "1. Build your profile", text: "Add projects, skills and certifications.", Icon: Folder, tone: "sage" },
  { title: "2. Take a practical test", text: "A real task for the skill you want verified.", Icon: Award, tone: "peach" },
  { title: "3. A reviewer checks it", text: "The SkillCred team grades it against a clear rubric.", Icon: Star, tone: "green" },
  { title: "4. Get Verified", text: "Passed skills show a Verified badge on your profile.", Icon: GraduationCap, tone: "lilac" },
];

export default function Features() {
  return (
    <section id="how-it-works" className="learners-section" aria-labelledby="learners-title">
      <div className="landing-container">
        <div className="learners-card">
          <p className="landing-eyebrow">How it works</p>
          <h2 id="learners-title">Add your work. Take a test. Get verified.</h2>
          <ul className="features-grid">
            {items.map(({ title, text, Icon, tone }) => (
              <li key={title} className="feature-item">
                <span className={`landing-icon icon-${tone}`}><Icon aria-hidden="true" /></span>
                <div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
