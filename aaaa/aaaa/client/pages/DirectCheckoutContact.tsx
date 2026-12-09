import { Link } from "react-router-dom";

function checkoutBackUrl(): string {
  const search = window.location.search;
  return `/checkout${search}`;
}

export default function DirectCheckoutContact() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-black px-4">
      <div className="w-full max-w-md">
        <div className="bg-white/10 rounded-3xl shadow-2xl p-8 border border-white/20 text-center">
          <h1 className="text-3xl font-bold text-white mb-2">Contact Us</h1>
          <p className="text-white/80 mb-8">Facing an issue? Reach out to us.</p>

          <div className="mb-4">
            <a
              href="tel:+919667687077"
              className="inline-block w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors"
            >
              📞 Call +91 9667687077
            </a>
          </div>

          <div className="mb-8">
            <a
              href="https://forms.gle/CJS6wXQis9hKe7Da8"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors"
            >
              ✉ Send us a Message
            </a>
          </div>

          <div className="pt-4 border-t border-white/20">
            <Link
              to={checkoutBackUrl()}
              id="goback"
              className="text-white/80 hover:text-white transition-colors"
            >
              ← Go Back
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
