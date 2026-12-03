import { FaWhatsapp, FaInstagram } from 'react-icons/fa';
import { FiMapPin, FiExternalLink } from 'react-icons/fi';

const CONTACT_ITEMS = [
  {
    title: 'WhatsApp',
    subtitle: 'Chat with us directly for quick inquiries & orders',
    display: '+91 9442114559',
    href: 'https://wa.me/919442114559',
    actionLabel: 'Message on WhatsApp',
    icon: <FaWhatsapp size={28} className="text-[#3F6A35] dark:text-emerald-400" />,
    iconBg: 'bg-[#EAFCEB] dark:bg-emerald-950/40 border-[#BEF4C3] dark:border-emerald-800/40',
  },
  {
    title: 'Instagram',
    subtitle: 'Follow us for fresh arrivals, offers & updates',
    display: '@ashwin_dates_and_dryfruits',
    href: 'https://www.instagram.com/ashwin_dates_and_dryfruits?gwpx=MTFxY29wdXVzM2N6dg==',
    actionLabel: 'Visit Instagram Profile',
    icon: <FaInstagram size={28} className="text-[#6B4327] dark:text-amber-400" />,
    iconBg: 'bg-[#FFF3EC] dark:bg-orange-950/40 border-[#FDDCC9] dark:border-orange-800/40',
  },
  {
    title: 'Store Location',
    subtitle: 'Visit our store in person for handpicked quality',
    display: 'Main Bazaar, 438, Virudhunagar, Tamil Nadu 626001',
    href: 'https://maps.app.goo.gl/SkosUyzRNHGESmDr9?g_st=aw',
    actionLabel: 'Open in Google Maps',
    icon: <FiMapPin size={28} className="text-[#5A582E] dark:text-yellow-400" />,
    iconBg: 'bg-[#FFF9E6] dark:bg-amber-950/40 border-[#FCEBAE] dark:border-amber-800/40',
  },
];

export default function Contact() {
  return (
    <div className="bg-gray-50 dark:bg-black text-gray-800 dark:text-gray-100">
      {/* Header Banner */}
      <section className="relative bg-gradient-to-tr from-[#3F6A35] via-[#5A582E] to-[#6B4327] text-white py-16 px-6 overflow-hidden">
        <div className="max-w-5xl mx-auto text-center relative z-10">
          <span className="inline-block bg-white/10 backdrop-blur-md border border-white/20 px-4 py-1 rounded-full text-xs font-semibold uppercase tracking-widest text-yellow-200 mb-4">
            Get in Touch
          </span>
          <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight mb-3">
            Contact Us
          </h1>
          <p className="text-sm md:text-base text-green-100 max-w-xl mx-auto opacity-90">
            Have questions about our dates, dry fruits, spices, or your order? Reach out to us directly on WhatsApp, Instagram, or visit our store.
          </p>
        </div>
      </section>

      {/* Interactive Contact Cards */}
      <section className="max-w-5xl mx-auto px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {CONTACT_ITEMS.map((item) => (
            <a
              key={item.title}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              className="group bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 p-8 rounded-3xl flex flex-col items-center text-center hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
            >
              <div className={`w-16 h-16 rounded-2xl border flex items-center justify-center mb-5 shadow-sm group-hover:scale-105 transition-transform ${item.iconBg}`}>
                {item.icon}
              </div>

              <h2 className="font-extrabold text-gray-900 dark:text-white text-lg mb-1.5">
                {item.title}
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">
                {item.subtitle}
              </p>

              <p className="font-bold text-sm text-[#3F6A35] dark:text-emerald-400 break-words mb-6">
                {item.display}
              </p>

              <span className="mt-auto inline-flex items-center gap-1.5 bg-gradient-to-r from-[#3F6A35] via-[#5A582E] to-[#6B4327] text-white px-5 py-2.5 rounded-full text-xs font-bold group-hover:opacity-90 transition">
                {item.actionLabel} <FiExternalLink size={13} />
              </span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
