import { Star, ShieldCheck, Users } from "lucide-react";

const cards = [
  {
    title: "Our mission",
    text: "Help anyone prove what they can do, with records employers can trust.",
    Icon: Star,
    tone: "peach",
  },
  {
    title: "Built on trust",
    text: "Every Verified badge means the person passed a practical SkillCred test, reviewed by our team.",
    Icon: ShieldCheck,
    tone: "green",
  },
  {
    title: "Who it’s for",
    text: "Anyone with skills to prove: students, self-taught builders, career switchers and professionals.",
    Icon: Users,
    tone: "lilac",
  },
];

export default function About() {
  return (
    <section id="about" className="about-section" aria-labelledby="about-title">
      <div className="landing-container">
        <div className="about-intro">
          <p className="landing-eyebrow">About us</p>
          <h2 id="about-title" className="landing-heading">
            Turning real work into <span>trusted credentials.</span>
          </h2>
          <p className="landing-description">
            Talented people often struggle to prove what they can do. We give them
            a way to show real skills, checked by real people.
          </p>
        </div>
        <div className="about-grid">
          {cards.map(({ title, text, Icon, tone }) => (
            <article key={title} className="about-card">
              <span className={`landing-icon icon-${tone}`}><Icon aria-hidden="true" /></span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
