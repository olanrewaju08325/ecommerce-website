import { useEffect } from 'react';
import { setMetaTags } from '../../lib/seo';

export function About() {
  useEffect(() => {
    setMetaTags({
      title: 'Our Story',
      description: 'Learn about Lima Essential mission to bring high-quality, modern essentials to everyday Nigerians at unbeatable prices.',
    });
  }, []);

  return (
    <div className="bg-white min-h-screen py-16">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-4xl font-bold text-gray-900 mb-8 text-center">About Lima Store</h1>
        <div className="text-lg text-gray-600 space-y-6 leading-relaxed">
          <p className="text-xl text-gray-800 font-medium text-center mb-8">
            Lima Store was founded with a simple objective: to bring high-quality, modern essentials to everyday Nigerians at unbeatable prices.
          </p>
          <p>
            We understand the challenges of finding authentic, durable goods online in Nigeria. That's why we've streamlined our supply chain and partnered with verified manufacturers to guarantee that every product you buy from Lima is 100% genuine.
          </p>
          <h2 className="text-2xl font-bold text-gray-900 mt-12 mb-4">Our Mission</h2>
          <p>
            To empower our customers with technology and home goods that enhance their daily lives, backed by a seamless shopping experience and responsive customer support.
          </p>
          <h2 className="text-2xl font-bold text-gray-900 mt-12 mb-4">Why Choose Us?</h2>
          <ul className="list-disc pl-6 space-y-3">
            <li>Guaranteed Authentic Products directly from manufacturers</li>
            <li>Fast Nationwide Delivery within 24-48 hours</li>
            <li>Secure localized payments with personal WhatsApp checkout flows</li>
            <li>Dedicated 24/7 dedicated local support team</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
