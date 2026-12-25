// ===================== THE PAGE =====================
const GAMES = [
  {
    id: 'lobby', name: 'The Trailhead (lobby)', tag: 'new', play: true, thumb: 'img/thumb-lobby.webp',
    one: 'Where players wait while the others join: walk around, kick the pinecone, roast a marshmallow, ring the bell, skip stones. Your tent has your color and the Trading Post; the board has the hike’s settings. Stand under the arch when you’re ready.',
    meta: "Wyatt's idea, Dec 24 · spec 87 · the room before a hike",
  },
  {
    id: 'sort', name: 'Sort Resource', tag: 'new', play: true, thumb: 'img/thumb-sort.webp',
    one: "Your field notes only make sense with everyone else's. Tools show what eyes can't: a pipette, a magnifying glass, a UV lamp, a scale.",
    meta: "Wyatt's idea, Dec 24 · shared puzzle",
  },
  {
    id: 'tent', name: 'Build-a-Tent', tag: 'new', play: true, thumb: 'img/thumb-tent.webp',
    one: "Camp is in the middle of a hedge maze. Fetch the tent's pieces from the edges; after dark, one of you aims the flashlight.",
    meta: "Wyatt's idea, Dec 24 · from Fetch Quest · live, together",
  },
  {
    id: 'crew', name: 'Trail Crew', tag: 'fixed', mock: mockCrew, thumb: 'img/thumb-crew.webp',
    one: 'A hand-built arena of rooms and corridors. More tools than hikers, so you swap tools to clear the way.',
    meta: 'From Logjam and Crops ’n’ Robbers · live, together',
    change: 'Dec 24 (second pass): rooms of different sizes joined by corridors; puddles (bucket) and critters (whistle); tools lie on stumps and E swaps the one you hold; gates only one hiker can open; blocks that need two tools in turn.',
    how: [
      '<b>Four tools:</b> the axe chops logs, the pickaxe breaks rocks, the bucket bails puddles, and the whistle sends a critter running down the corridor away from you.',
      '<b>E swaps tools:</b> stand next to a tool on a stump and press E to drop yours and take it. From Tier III there are more tools than hikers.',
      '<b>Only one hiker:</b> a gate tied in a hiker\u2019s color opens only for that hiker, whatever they hold, so the right person has to get there.',
      '<b>Two tools in turn:</b> a rock sitting in a puddle needs the bucket first, then the pickaxe.',
      '<b>Critters move, not vanish:</b> whistle from the wrong side and the critter runs into the corridor you needed.',
      'Clear every block before time runs out. Layouts are made by hand, like Logjam\u2019s.',
    ],
    tiers: ['I: logs and rocks, a tool each, small arena', 'II: bigger arena, corridors, a gate for one hiker', 'III: bucket and whistle join, more tools than hikers, E to swap (shown)', 'IV: rocks in puddles and logs on rocks (two tools in turn); logs that roll when chopped from the side', 'V: the biggest arena, critters that come back after a while'],
    more: 'With 3 players the bucket is in play from Tier I; with 4, all four tools are, one each, and from Tier III the two-tool blocks and one-hiker gates make players swap.',
  },
  {
    id: 'supply', name: 'Supply Line', tag: 'fixed', mock: mockSupply, wide: true, thumb: 'img/thumb-supply.webp',
    one: 'Like Two-Axis Taxi: steer the supply basket through a canyon, each player on their own directions, and grab clocks near the walls.',
    meta: 'From Two-Axis Taxi · live, together',
    change: 'Dec 24 (second pass): redrawn in the game\u2019s greens as pixel art; clocks near the walls add time if you steer close enough to grab them.',
    how: [
      'The basket rides the supply line through the canyon to camp, a set distance away.',
      '<b>Two players:</b> first in the Line up steers up and down, second left and right. <b>Three:</b> up / down / left and right. <b>Four:</b> a direction each.',
      'Moving up or down the Line up swaps jobs.',
      '<b>Clocks:</b> each one sits near a wall and adds 5 seconds, but steering close risks a bump.',
      'Dodge branches, birds, falling rocks and waterfalls. Three bumps send it back to the last post.',
    ],
    tiers: ['I: a short course with wide passages, clocks easy to reach', 'II: narrower, with birds (shown)', 'III: swinging branches and falling rocks', 'IV: gusts that push the basket; clocks tucked into side pockets', 'V: a long course that doubles back'],
  },
  {
    id: 'lost', name: 'Lost in the Maze', tag: 'fixed', mock: mockLost, wide: true, thumb: 'img/thumb-lost.webp',
    one: 'Separated in a stone garden maze at dusk. Holler, and steer by the fountain, the benches and the statue.',
    meta: 'From Murky Maze (was Lost in the Fog) · live, together',
    change: 'Dec 24: set in a real hedge maze with stone paths, and garden landmarks to say where you are. Second pass: redrawn in the game\u2019s greens.',
    how: [
      'Each player sees only a little way. Paths you have walked stay dimly on your screen.',
      '<b>Space hollers:</b> rings spread from where you are on the others\u2019 screens.',
      'The fountain in the middle, the benches, the statue, the sundial and the lamp let you say where you are.',
      'Find each other before dark. With 3 or 4 players, everyone has to meet.',
    ],
    tiers: ['I: a small maze', 'II: a bigger one (shown)', 'III: thicker fog', 'IV: a gardener walks the paths and sends you back', 'V: hollers fade sooner, and hedges look alike'],
  },
  {
    id: 'map', name: 'Map & Compass', tag: 'fixed', mock: mockMap, wide: true, thumb: 'img/thumb-map.webp',
    one: 'One walks, one reads the map. The only things that stand out are the landmarks, and nobody has named them.',
    meta: "Wyatt's idea · live, together",
    change: 'Dec 24 (second pass): pixel art in the greens; nine landmarks each drawn their own way, with no names on them; trees spread evenly everywhere, so only what the map reader says shows the way.',
    how: [
      '<b>The walker</b> sees only close up. The ground looks the same everywhere and the trees are spread evenly, so nothing shows the trail. Off the trail means back to the last landmark.',
      '<b>The map reader</b> sees the whole trail and every landmark, but not the walker.',
      'Landmarks look the same on both screens and have no names: the players call them what they like ("the tree that splits in two").',
      'With 3 or 4 players: two walkers on different trails share one map, or two readers each hold half of it.',
    ],
    tiers: ['I: a few landmarks, a short trail', 'II: more turns', 'III: look-alikes (two pines, only one split)', 'IV: animals that move (the deer wanders off)', 'V: dusk, so the walker sees less'],
  },
  {
    id: 'shadow', name: 'Shadow Puppets', tag: 'fixed', mock: mockShadow, thumb: 'img/thumb-shadow.webp',
    one: 'Together your hands have to make the shape on the tent wall. It isn\u2019t an animal, just a shape, like real shadow play.',
    meta: 'From Shadow Play',
    change: 'Dec 24: abstract shapes instead of animals; both hands from Tier III; overlapping parts from Tier IV. (Colors were tried and taken out for now.)',
    how: [
      'The wall shows a shape to make, and a small MAKE THIS card shows it solid.',
      'Each player picks a hand shape for each of their hands (arch, wedge, disc, bar, hook, fan, step, crescent). Shadows show on the wall as they pick.',
      'Each player sees only their own hand tray, so they talk through who makes what.',
      'All parts right: the next shape. Time runs out: the round ends.',
    ],
    tiers: ['I: one hand each, four shapes, the parts apart', 'II: eight shapes', 'III: both hands each, parts touching', 'IV: parts overlap, so it\u2019s hard to tell where one hand ends (shown)', 'V: players swap spots between shapes, and some parts are turned'],
    more: 'With 3 or 4 players: more parts on the wall, one or two hands each.',
  },
  {
    id: 'canoe', name: 'Canoe Carry', tag: 'old', img: 'img/canoe.webp', thumb: 'img/canoe-thumb.webp',
    one: 'Carry the canoe through the woods to the lake without bumping it. Each of you moves your own end.',
    meta: "Wyatt's idea · like Carry the Glass · Dec 11",
    how: ['One player has the front, one the back. The canoe turns between you.', 'Every bump scratches it; too many and it cracks.'],
    tiers: ['Tighter gaps, rolling rocks', 'From Tier IV, a log to lift it over'],
    more: 'With 3 or 4 players: four corners, so it can tip side to side too.',
  },
  {
    id: 'cover', name: 'Cover Me!', tag: 'old', img: 'img/cover.webp', thumb: 'img/cover-thumb.webp',
    one: 'One picks huckleberries while wasps dive; the other pops them with a slingshot.',
    meta: "Wyatt's idea · Dec 11",
    how: ['The picker gathers berries; a sting drops some.', 'The slingshot fires pinecones from the edge of the clearing.', 'Pick enough before time runs out.'],
    tiers: ['More, faster and swerving wasps', 'From Tier IV, a hornet that takes two hits'],
    more: 'With 3 or 4 players: two pickers and two slingshots, and more wasps.',
  },
];
const TAG = { new: '<span class="tag new">NEW · PLAYABLE</span>', fixed: '<span class="tag fixed">REDRAWN</span>', old: '<span class="tag">DEC 11</span>' };

const App = {
  current: null,
  init() {
    const cards = document.getElementById('cards');
    cards.innerHTML = GAMES.map((g) => `<div class="card" data-id="${g.id}"><img src="${g.thumb}" alt="${g.name}"><div class="body"><div class="name">${g.name.toUpperCase()}${TAG[g.tag]}</div><div class="one">${g.one}</div><div class="meta">${g.meta}</div></div></div>`).join('');
    cards.querySelectorAll('.card').forEach((cd) => cd.addEventListener('click', () => { location.hash = cd.dataset.id; }));
    window.addEventListener('hashchange', () => this.route());
    this.route();
  },
  show(id) {
    ['menu', 'detail', 'sort', 'tent', 'lobby'].forEach((v) => document.getElementById(`view-${v}`).classList.toggle('hidden', v !== id));
    window.scrollTo(0, 0);
  },
  route() {
    const id = location.hash.slice(1);
    if (this.current && this.current.unmount) this.current.unmount();
    this.current = null;
    const g = GAMES.find((x) => x.id === id);
    if (!g) { this.show('menu'); return; }
    if (g.play) {
      this.show(g.id);
      const root = document.getElementById(`view-${g.id}`);
      root.innerHTML = '';
      const back = el('button', 'back', '&larr; ALL CO-OP GAMES');
      back.onclick = () => { location.hash = ''; };
      root.appendChild(back);
      const box = el('div');
      root.appendChild(box);
      this.current = { sort: SortGame, tent: TentGame, lobby: LobbyGame }[g.id];
      this.current.mount(box);
      return;
    }
    this.show('detail');
    const d = document.getElementById('view-detail');
    const notes = `
      ${g.change ? `<div class="change">${g.change}</div>` : ''}
      <h3>HOW IT PLAYS</h3><ul>${g.how.map((x) => `<li>${x}</li>`).join('')}</ul>
      <h3>TIERS</h3><ul>${g.tiers.map((x) => `<li>${x}</li>`).join('')}</ul>
      ${g.more ? `<h3>3 OR 4 PLAYERS</h3><p>${g.more}</p>` : ''}
      <h3>ONLINE</h3><p>Online hikes only, and the Gallery with friends. Each player on their own device.</p>`;
    d.innerHTML = `<button class="back">&larr; ALL CO-OP GAMES</button>
      <div class="detail ${g.wide ? 'wide' : ''}">
        <div><h2>${g.name.toUpperCase()}</h2><div class="sub">${g.one}</div>
          ${g.mock ? '<canvas class="shot"></canvas>' : `<img class="shot" src="${g.img}" alt="${g.name}">`}
          <div class="caption">${g.mock ? 'Mock-up, redrawn Dec 24.' : 'Mock-up from Dec 11; to be tried once it is built.'} ${g.meta}</div></div>
        <div class="notes">${notes}</div>
      </div>`;
    d.querySelector('.back').onclick = () => { location.hash = ''; };
    if (g.mock) {
      const cv = d.querySelector('canvas');
      document.fonts.load('16px EditUndo').then(() => g.mock(cv));
    }
  },
};
// Keep each game's tier and player picks when the page reloads for a new version.
{
  const hot = window.claude && window.claude.hot;
  if (hot) hot.snapshot(() => ({ sort: { ...SortGame.opts }, tent: { ...TentGame.opts }, lobby: { ...LobbyGame.opts } }));
  const boot = (d) => {
    if (d && d.sort) Object.assign(SortGame.opts, d.sort);
    if (d && d.tent) Object.assign(TentGame.opts, d.tent);
    if (d && d.lobby) Object.assign(LobbyGame.opts, d.lobby);
    document.fonts.load('16px EditUndo').finally(() => App.init());
  };
  if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {});
}
