// Xevon account settings.
//
// New accounts are regular accounts. A valid team code creates a dev or
// staff account. Only the SHA-256 hashes are on the site; the codes are not.
//
// To change a code, run this in a terminal and put the result in the hash:
//   printf '%s' 'YOUR-NEW-CODE' | sha256sum
// Keep the code private. Send it to the team in Discord only.

window.XEVON_ACCOUNTS = {
  storageKey: "xevon.accounts.v1",
  sessionKey: "xevon.session.v1",
  teamCodes: {
    dev: "f6360d4cb220f6017a0c4cd21aec2e920ea2b14ef062d49edcf00c8b63f4215d",
    staff: "2e00f32a777678029663f3340e5714aa8a2277a82eab08a8e68247c8d7d1c3ad",
  },
};
