export default function Legal({ kind }) {
  return (
    <div className="wrap" style={{ padding: '120px 20px 60px', maxWidth: 800 }}>
      {kind === 'privacy' ? (<>
        <h2>Privacy policy</h2>
        <p>Prāṇasūtra collects only the information needed to manage your camp appointments and consultations: name, email, optional phone, and the details you or your doctor record during care.</p>
        <p>Your records are visible only to you and the doctor treating you. Sensitive actions are written to an audit log. Passwords are stored only as salted argon2id hashes.</p>
        <p>You may ask for a copy of your data or request correction through the camp administrator. This page describes the design of the system and is not legal advice; adapt it with counsel before real-world use.</p>
      </>) : (<>
        <h2>Terms of use</h2>
        <p>Prāṇasūtra is a scheduling and record-keeping tool for community health camps. It does not provide emergency services or replace professional medical advice. In an emergency call 112 or 108.</p>
        <p>You agree to provide accurate information and to keep your login private. Accounts may be deactivated for misuse.</p>
      </>)}
    </div>
  );
}
