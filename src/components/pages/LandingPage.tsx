import Navbar from "../Navbar";
import Hero from "../Hero";
import About from "../About";
import Features from "../Features";
import Pricing from "../Pricing";
import FAQ from "../FAQ";
import Footer from "../Footer";
import "../../landing.css";

export default function LandingPage() {
  return (
    <div className="landing-page">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <div className="landing-intro">
        <Navbar />
        <main id="main-content">
          <Hero />
          <About />
          <Features />
          <Pricing />
          <FAQ />
        </main>
      </div>
      <Footer />
    </div>
  );
}
