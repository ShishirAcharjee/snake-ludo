/* Online play settings.
   Snake Ludo uses the free public PeerJS service to introduce players to each other;
   after that the browsers talk directly. To run your own PeerJS server instead, fill in
   PEER, for example: { host: 'peer.example.com', port: 443, path: '/', secure: true } */
self.SL_CONFIG = {
  PEER: {},
  PREFIX: 'snake-ludo-v13-',   // keeps our room codes apart from other apps on the same server
  TURN_SECONDS: 60            // an online player who does nothing for this long is played for
};
