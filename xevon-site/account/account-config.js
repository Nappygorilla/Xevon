// Xevon account settings.
//
// New accounts are regular accounts. A valid team code creates a dev,
// staff or owner account. Only the SHA-256 hashes are on the site; the
// codes are not.
//
// To change a code, run this in a terminal and put the result in the hash:
//   printf '%s' 'YOUR-NEW-CODE' | sha256sum
// Keep the code private. Send it to the team in Discord only.

window.XEVON_ACCOUNTS = {
  storageKey: "xevon.accounts.v1",
  sessionKey: "xevon.session.v1",
  teamCodes: {
    owner: "ddb5077e6189fc1844fc7d4735461ceabf2e39e7026a9d7e364812b5fd1d6f05",
    dev: "f6360d4cb220f6017a0c4cd21aec2e920ea2b14ef062d49edcf00c8b63f4215d",
    staff: "2e00f32a777678029663f3340e5714aa8a2277a82eab08a8e68247c8d7d1c3ad",
  },
};
