export function PrivacyPolicy() {
  return (
    <div className="bg-white min-h-screen py-16">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-gray-600 text-lg leading-relaxed">
        <h1 className="text-4xl font-bold text-gray-900 mb-8 text-center">Privacy Policy</h1>
        <p className="mb-6">At Lima Store, your privacy is critically important to us.</p>

        <h2 className="text-2xl font-bold text-gray-900 mt-10 mb-4">Information We Collect</h2>
        <p className="mb-4">We only collect information about you if we have a reason to do so—for example, to provide our Services, to communicate with you, or to make our Services better.</p>
        <ul className="list-disc pl-6 space-y-2 mb-8">
          <li><strong>Basic Account Information:</strong> We ask for basic information from you in order to set up your account. For example, we require individuals who sign up to provide an email address and password.</li>
          <li><strong>Transaction and Billing Information:</strong> If you buy something from us, you will provide additional personal and payment information that is required to process the transaction.</li>
        </ul>

        <h2 className="text-2xl font-bold text-gray-900 mt-10 mb-4">How We Use Information</h2>
        <ul className="list-disc pl-6 space-y-2 mb-8">
          <li>To provide our Services, such as filling your orders and maintaining your account.</li>
          <li>To further develop and improve our Services.</li>
          <li>To communicate with you.</li>
        </ul>

        <h2 className="text-2xl font-bold text-gray-900 mt-10 mb-4">Security</h2>
        <p className="mb-4">While no online service is 100% secure, we work very hard to protect information about you against unauthorized access, use, alteration, or destruction, and take reasonable measures to do so.</p>
      </div>
    </div>
  );
}
