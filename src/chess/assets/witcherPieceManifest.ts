import {
  AiDifficultyTier,
  BoardThemeId,
  PieceColor,
  PieceIdentity,
  PieceType,
  RavenPersonalityInfo,
  TimeControlConfig,
  WitcherCharacterId,
} from '../types/chess';

export const WITCHER_PIECE_IDENTITIES: Record<WitcherCharacterId, PieceIdentity> = {
  // ---------------- WHITE ARMY — THE WITCHERS ----------------
  geralt: {
    slotId: 'geralt',
    color: 'w',
    role: 'k',
    name: 'Geralt of Rivia',
    factionTitle: 'White Army · The Witchers',
    subtitle: 'White Wolf · King',
    loreNote: 'Bậc thầy Trường phái Sói với song kiếm thép và bạc cùng huy chương Sói trắng.',
    variantIndex: 0,
  },
  yennefer: {
    slotId: 'yennefer',
    color: 'w',
    role: 'q',
    name: 'Yennefer of Vengerberg',
    factionTitle: 'White Army · The Witchers',
    subtitle: 'Sorceress of Obsidian & Lilac · Queen',
    loreNote: 'Nữ pháp sư quyền uy với ma thuật tử đinh hương tím sẫm và trang phục nhung đen viền bạc.',
    variantIndex: 0,
  },
  triss: {
    slotId: 'triss',
    color: 'w',
    role: 'b',
    name: 'Triss Merigold',
    factionTitle: 'White Army · The Witchers',
    subtitle: 'Pyromancer of Maribor · Bishop',
    loreNote: 'Nữ pháp sư kiểm soát hỏa thuật chuẩn xác trên đường chéo chiến trường.',
    variantIndex: 0,
  },
  vesemir: {
    slotId: 'vesemir',
    color: 'w',
    role: 'b',
    name: 'Vesemir',
    factionTitle: 'White Army · The Witchers',
    subtitle: 'Elder Master of Kaer Morhen · Bishop',
    loreNote: 'Lão sư phụ dày dạn kinh nghiệm với giáp chiến và kiếm bạc cổ.',
    variantIndex: 1,
  },
  wolf_rider_1: {
    slotId: 'wolf_rider_1',
    color: 'w',
    role: 'n',
    name: 'Wolf School Knight (Roach Vanguard)',
    factionTitle: 'White Army · The Witchers',
    subtitle: 'Witcher Rider · Knight',
    loreNote: 'Kỵ sĩ Trường phái Sói giáp bạc cưỡi chiến mã xông pha.',
    variantIndex: 0,
  },
  wolf_rider_2: {
    slotId: 'wolf_rider_2',
    color: 'w',
    role: 'n',
    name: 'Wolf School Knight (Silver Spur)',
    factionTitle: 'White Army · The Witchers',
    subtitle: 'Witcher Rider · Knight',
    loreNote: 'Kỵ sĩ săn quái vật với khiên khắc ấn Quen và thương thép.',
    variantIndex: 1,
  },
  kaer_morhen_1: {
    slotId: 'kaer_morhen_1',
    color: 'w',
    role: 'r',
    name: 'Kaer Morhen North Bastion',
    factionTitle: 'White Army · The Witchers',
    subtitle: 'Ancient Keep Tower · Rook',
    loreNote: 'Tháp canh phía Bắc của pháo đài Kaer Morhen khắc cổ ngữ phòng thủ.',
    variantIndex: 0,
  },
  kaer_morhen_2: {
    slotId: 'kaer_morhen_2',
    color: 'w',
    role: 'r',
    name: 'Kaer Morhen Pendulum Keep',
    factionTitle: 'White Army · The Witchers',
    subtitle: 'Fortress Citadel · Rook',
    loreNote: 'Tháp đá rêu phong vững chãi bảo vệ tuyến sau đội quân Witcher.',
    variantIndex: 1,
  },
  apprentice_1: {
    slotId: 'apprentice_1',
    color: 'w',
    role: 'p',
    name: 'Witcher Apprentice · Adept I',
    factionTitle: 'White Army · The Witchers',
    subtitle: 'Trial Initiate · Pawn',
    loreNote: 'Môn đồ Trường phái Sói mang kiếm ngắn và áo choàng lữ hành.',
    variantIndex: 0,
  },
  apprentice_2: {
    slotId: 'apprentice_2',
    color: 'w',
    role: 'p',
    name: 'Witcher Apprentice · Adept II',
    factionTitle: 'White Army · The Witchers',
    subtitle: 'Trial Initiate · Pawn',
    loreNote: 'Học viên trẻ giữ khiên tròn và lưỡi dao bạc thử luyện.',
    variantIndex: 1,
  },
  apprentice_3: {
    slotId: 'apprentice_3',
    color: 'w',
    role: 'p',
    name: 'Witcher Apprentice · Adept III',
    factionTitle: 'White Army · The Witchers',
    subtitle: 'Trial Initiate · Pawn',
    loreNote: 'Chiến binh tập sự với túi dược thảo và giáo săn.',
    variantIndex: 2,
  },
  apprentice_4: {
    slotId: 'apprentice_4',
    color: 'w',
    role: 'p',
    name: 'Witcher Apprentice · Adept IV',
    factionTitle: 'White Army · The Witchers',
    subtitle: 'Trial Initiate · Pawn',
    loreNote: 'Người gác tiên phong mang ấn Igni trên giáp da.',
    variantIndex: 3,
  },
  apprentice_5: {
    slotId: 'apprentice_5',
    color: 'w',
    role: 'p',
    name: 'Witcher Apprentice · Adept V',
    factionTitle: 'White Army · The Witchers',
    subtitle: 'Trial Initiate · Pawn',
    loreNote: 'Học viên cận chiến cầm trường kiếm tập luyện.',
    variantIndex: 0,
  },
  apprentice_6: {
    slotId: 'apprentice_6',
    color: 'w',
    role: 'p',
    name: 'Witcher Apprentice · Adept VI',
    factionTitle: 'White Army · The Witchers',
    subtitle: 'Trial Initiate · Pawn',
    loreNote: 'Môn đồ phòng tuyến cánh phải với mũ trùm da thuộc.',
    variantIndex: 1,
  },
  apprentice_7: {
    slotId: 'apprentice_7',
    color: 'w',
    role: 'p',
    name: 'Witcher Apprentice · Adept VII',
    factionTitle: 'White Army · The Witchers',
    subtitle: 'Trial Initiate · Pawn',
    loreNote: 'Thợ săn trẻ chuyên truy dấu yêu ma rừng thẳm.',
    variantIndex: 2,
  },
  apprentice_8: {
    slotId: 'apprentice_8',
    color: 'w',
    role: 'p',
    name: 'Witcher Apprentice · Adept VIII',
    factionTitle: 'White Army · The Witchers',
    subtitle: 'Trial Initiate · Pawn',
    loreNote: 'Môn đồ canh gác biên ải Kaer Morhen.',
    variantIndex: 3,
  },

  // ---------------- BLACK ARMY — THE MONSTERS ----------------
  eredin: {
    slotId: 'eredin',
    color: 'b',
    role: 'k',
    name: 'Eredin Bréacc Glas',
    factionTitle: 'Black Army · The Monsters',
    subtitle: 'King of the Wild Hunt · King',
    loreNote: 'Quốc vương Wild Hunt với mũ giáp sọ sừng đen và đại kiếm băng giá.',
    variantIndex: 0,
  },
  crones: {
    slotId: 'crones',
    color: 'b',
    role: 'q',
    name: 'The Crones of Crookback Bog',
    factionTitle: 'Black Army · The Monsters',
    subtitle: 'Eldritch Ladies of the Wood · Queen',
    loreNote: 'Thực thể phù thủy cổ xưa của Đầm Lầy Lưng Cong với quyền trượng xương và ma thuật huyết sắc.',
    variantIndex: 0,
  },
  leshen: {
    slotId: 'leshen',
    color: 'b',
    role: 'b',
    name: 'Ancient Leshen',
    factionTitle: 'Black Army · The Monsters',
    subtitle: 'Spirit of the Primordial Forest · Bishop',
    loreNote: 'Linh hồn rừng cổ đại mang đầu sọ hươu sừng nhọn và rễ cây quấn quanh thân.',
    variantIndex: 0,
  },
  katakan: {
    slotId: 'katakan',
    color: 'b',
    role: 'b',
    name: 'Katakan Higher Vampire',
    factionTitle: 'Black Army · The Monsters',
    subtitle: 'Bloodthirsty Night Stalker · Bishop',
    loreNote: 'Ma cà rồng bậc cao ẩn mình trong màn đêm với đôi cánh dơi và móng vuốt dài.',
    variantIndex: 1,
  },
  wild_hunt_rider_1: {
    slotId: 'wild_hunt_rider_1',
    color: 'b',
    role: 'n',
    name: 'Wild Hunt Rider (Red Hounds)',
    factionTitle: 'Black Army · The Monsters',
    subtitle: 'Spectral Cavalry · Knight',
    loreNote: 'Kỵ binh ma quái cưỡi chiến mã giáp xương từ thế giới băng giá.',
    variantIndex: 0,
  },
  wild_hunt_rider_2: {
    slotId: 'wild_hunt_rider_2',
    color: 'b',
    role: 'n',
    name: 'Wild Hunt Rider (Naglfar Guard)',
    factionTitle: 'Black Army · The Monsters',
    subtitle: 'Spectral Cavalry · Knight',
    loreNote: 'Kỵ sĩ tiên phong mang kích hắc ám và áo choàng rách.',
    variantIndex: 1,
  },
  golem: {
    slotId: 'golem',
    color: 'b',
    role: 'r',
    name: 'Rune Stone Golem',
    factionTitle: 'Black Army · The Monsters',
    subtitle: 'Arcane Monolith Construct · Rook',
    loreNote: 'Khối đá khổng lồ được đánh thức bởi cổ ngữ huyết đỏ.',
    variantIndex: 0,
  },
  cyclops: {
    slotId: 'cyclops',
    color: 'b',
    role: 'r',
    name: 'Mountain Cyclops',
    factionTitle: 'Black Army · The Monsters',
    subtitle: 'One-Eyed Siege Brute · Rook',
    loreNote: 'Quái vật độc nhãn khổng lồ với chùy đá nặng nề nghiền nát phòng tuyến.',
    variantIndex: 1,
  },
  drowner_1: {
    slotId: 'drowner_1',
    color: 'b',
    role: 'p',
    name: 'Bog Drowner I',
    factionTitle: 'Black Army · The Monsters',
    subtitle: 'Swamp Fiend · Pawn',
    loreNote: 'Quái vật đầm lầy vây lưng sắc nhọn rình rập dưới sương mù.',
    variantIndex: 0,
  },
  drowner_2: {
    slotId: 'drowner_2',
    color: 'b',
    role: 'p',
    name: 'Bog Drowner II',
    factionTitle: 'Black Army · The Monsters',
    subtitle: 'Swamp Fiend · Pawn',
    loreNote: 'Sinh vật thủy quái lao lên từ vùng nước đen.',
    variantIndex: 1,
  },
  drowner_3: {
    slotId: 'drowner_3',
    color: 'b',
    role: 'p',
    name: 'Bog Drowner III',
    factionTitle: 'Black Army · The Monsters',
    subtitle: 'Swamp Fiend · Pawn',
    loreNote: 'Thủy quái với hàm răng lởm chởm và móng vuốt.',
    variantIndex: 0,
  },
  drowner_4: {
    slotId: 'drowner_4',
    color: 'b',
    role: 'p',
    name: 'Bog Drowner IV',
    factionTitle: 'Black Army · The Monsters',
    subtitle: 'Swamp Fiend · Pawn',
    loreNote: 'Kẻ săn mồi bờ sông Velen.',
    variantIndex: 1,
  },
  ghoul_1: {
    slotId: 'ghoul_1',
    color: 'b',
    role: 'p',
    name: 'Necrophage Ghoul I',
    factionTitle: 'Black Army · The Monsters',
    subtitle: 'Carrion Stalker · Pawn',
    loreNote: 'Quái vật ăn xác với gai lưng nhô cao và cặp vuốt cong.',
    variantIndex: 2,
  },
  ghoul_2: {
    slotId: 'ghoul_2',
    color: 'b',
    role: 'p',
    name: 'Necrophage Ghoul II',
    factionTitle: 'Black Army · The Monsters',
    subtitle: 'Carrion Stalker · Pawn',
    loreNote: 'Sinh vật gù lưng khát máu rình rập chiến trường.',
    variantIndex: 3,
  },
  ghoul_3: {
    slotId: 'ghoul_3',
    color: 'b',
    role: 'p',
    name: 'Necrophage Ghoul III',
    factionTitle: 'Black Army · The Monsters',
    subtitle: 'Carrion Stalker · Pawn',
    loreNote: 'Alghoul hung tợn nổi gai xương.',
    variantIndex: 2,
  },
  ghoul_4: {
    slotId: 'ghoul_4',
    color: 'b',
    role: 'p',
    name: 'Necrophage Ghoul IV',
    factionTitle: 'Black Army · The Monsters',
    subtitle: 'Carrion Stalker · Pawn',
    loreNote: 'Quái thú nghĩa địa tấn công theo bầy.',
    variantIndex: 3,
  },
};

export const INITIAL_SQUARE_TO_SLOT: Record<string, WitcherCharacterId> = {
  // White
  a1: 'kaer_morhen_1',
  b1: 'wolf_rider_1',
  c1: 'triss',
  d1: 'yennefer',
  e1: 'geralt',
  f1: 'vesemir',
  g1: 'wolf_rider_2',
  h1: 'kaer_morhen_2',
  a2: 'apprentice_1',
  b2: 'apprentice_2',
  c2: 'apprentice_3',
  d2: 'apprentice_4',
  e2: 'apprentice_5',
  f2: 'apprentice_6',
  g2: 'apprentice_7',
  h2: 'apprentice_8',
  // Black
  a8: 'golem',
  b8: 'wild_hunt_rider_1',
  c8: 'leshen',
  d8: 'crones',
  e8: 'eredin',
  f8: 'katakan',
  g8: 'wild_hunt_rider_2',
  h8: 'cyclops',
  a7: 'drowner_1',
  b7: 'drowner_2',
  c7: 'ghoul_1',
  d7: 'ghoul_2',
  e7: 'drowner_3',
  f7: 'drowner_4',
  g7: 'ghoul_3',
  h7: 'ghoul_4',
};

/**
 * Modular asset registry allowing instant drop-in replacement with custom PNG/WebP 2D sprites
 * or custom GLB 3D meshes placed in `/public/chess-assets/`.
 */
export interface CustomPieceAssetOverride {
  image2dUrl?: string;
  model3dGlbUrl?: string;
}

export const CUSTOM_PIECE_ASSETS: Partial<Record<WitcherCharacterId, CustomPieceAssetOverride>> = {
  // Example drop-in replacement:
  // geralt: { image2dUrl: '/chess-assets/2d/geralt.png', model3dGlbUrl: '/chess-assets/3d/geralt.glb' },
};

export function getFallbackSlotForPiece(color: PieceColor, role: PieceType): WitcherCharacterId {
  if (color === 'w') {
    switch (role) {
      case 'k':
        return 'geralt';
      case 'q':
        return 'yennefer';
      case 'b':
        return 'triss';
      case 'n':
        return 'wolf_rider_1';
      case 'r':
        return 'kaer_morhen_1';
      case 'p':
        return 'apprentice_1';
    }
  }
  switch (role) {
    case 'k':
      return 'eredin';
    case 'q':
      return 'crones';
    case 'b':
      return 'leshen';
    case 'n':
      return 'wild_hunt_rider_1';
    case 'r':
      return 'golem';
    case 'p':
      return 'drowner_1';
  }
}

export const AI_DIFFICULTY_TIERS: AiDifficultyTier[] = [
  {
    id: 'beginner',
    label: 'Beginner',
    elo: 400,
    skillLevel: 0,
    depth: 1,
    movetimeMs: 140,
    multiPv: 5,
    rank: 'Tân binh Velen',
    description: 'Đôi khi bỏ sót chiến thuật cơ bản, phù hợp làm quen bàn cờ.',
  },
  {
    id: 'easy',
    label: 'Easy',
    elo: 600,
    skillLevel: 2,
    depth: 2,
    movetimeMs: 180,
    multiPv: 4,
    rank: 'Lính gác Novigrad',
    description: 'Biết phát triển quân cơ bản nhưng dễ rơi vào bẫy đòn đôi.',
  },
  {
    id: 'casual',
    label: 'Casual',
    elo: 800,
    skillLevel: 4,
    depth: 3,
    movetimeMs: 220,
    multiPv: 3,
    rank: 'Thợ săn hợp đồng',
    description: 'Chơi tự nhiên, nhịp độ nhẹ nhàng.',
  },
  {
    id: 'novice',
    label: 'Novice',
    elo: 1000,
    skillLevel: 6,
    depth: 4,
    movetimeMs: 280,
    multiPv: 3,
    rank: 'Môn đồ Kaer Morhen',
    description: 'Nhận biết đòn chiếu hết nhanh và bảo vệ quân tốt hơn.',
  },
  {
    id: 'intermediate',
    label: 'Intermediate',
    elo: 1200,
    skillLevel: 8,
    depth: 5,
    movetimeMs: 360,
    multiPv: 2,
    rank: 'Kỵ sĩ Trường phái Sói',
    description: 'Cân bằng giữa tấn công và phòng thủ, trừng phạt sai lầm rõ rệt.',
  },
  {
    id: 'club',
    label: 'Club Player',
    elo: 1400,
    skillLevel: 10,
    depth: 6,
    movetimeMs: 450,
    multiPv: 2,
    rank: 'Chiến lược gia Oxenfurt',
    description: 'Hiểu khai cuộc chuẩn và khai thác tốt cột mở, ô yếu.',
  },
  {
    id: 'advanced',
    label: 'Advanced',
    elo: 1600,
    skillLevel: 13,
    depth: 8,
    movetimeMs: 550,
    multiPv: 1,
    rank: 'Pháp sư Hội đồng',
    description: 'Tính sâu đòn phối hợp nhiều nước và cờ tàn chắc chắn.',
  },
  {
    id: 'expert',
    label: 'Expert',
    elo: 1800,
    skillLevel: 15,
    depth: 10,
    movetimeMs: 700,
    multiPv: 1,
    rank: 'Bậc thầy Trường phái Mèo',
    description: 'Sắc bén trong chiến thuật, áp lực liên tục lên Vua đối phương.',
  },
  {
    id: 'candidate',
    label: 'Candidate',
    elo: 2000,
    skillLevel: 17,
    depth: 12,
    movetimeMs: 850,
    multiPv: 1,
    rank: 'Tướng quân Wild Hunt',
    description: 'Độ chính xác cao ở cả trung cuộc lẫn cờ tàn phức tạp.',
  },
  {
    id: 'master',
    label: 'Master',
    elo: 2200,
    skillLevel: 19,
    depth: 14,
    movetimeMs: 1000,
    multiPv: 1,
    rank: 'Đại sư Phương Bắc',
    description: 'Gần như không mắc sai lầm chiến thuật, kiểm soát thế trận chặt chẽ.',
  },
  {
    id: 'grandmaster',
    label: 'Grandmaster',
    elo: 2500,
    skillLevel: 20,
    depth: 16,
    movetimeMs: 1200,
    multiPv: 1,
    rank: 'Sức mạnh tối thượng Stockfish',
    description: 'Chế độ tối đa của Stockfish không giới hạn sức mạnh.',
  },
];

export const TIME_CONTROL_PRESETS: TimeControlConfig[] = [
  {id: 'bullet-1-0', label: 'Bullet 1+0', category: 'bullet', initialSeconds: 60, incrementSeconds: 0},
  {id: 'bullet-2-1', label: 'Bullet 2+1', category: 'bullet', initialSeconds: 120, incrementSeconds: 1},
  {id: 'blitz-3-0', label: 'Blitz 3+0', category: 'blitz', initialSeconds: 180, incrementSeconds: 0},
  {id: 'blitz-3-2', label: 'Blitz 3+2', category: 'blitz', initialSeconds: 180, incrementSeconds: 2},
  {id: 'blitz-5-0', label: 'Blitz 5+0', category: 'blitz', initialSeconds: 300, incrementSeconds: 0},
  {id: 'rapid-10-0', label: 'Rapid 10+0', category: 'rapid', initialSeconds: 600, incrementSeconds: 0},
  {id: 'rapid-15-10', label: 'Rapid 15+10', category: 'rapid', initialSeconds: 900, incrementSeconds: 10},
  {id: 'classical-30-0', label: 'Classical 30+0', category: 'classical', initialSeconds: 1800, incrementSeconds: 0},
  {id: 'unlimited', label: 'Không giới hạn', category: 'unlimited', initialSeconds: 0, incrementSeconds: 0},
];

export const RAVEN_PERSONALITIES: RavenPersonalityInfo[] = [
  {
    id: 'strategist',
    label: 'THE STRATEGIST',
    title: 'Quân Sư Lạnh Lùng',
    description: 'Phân tích thế trận sắc bén, tập trung cấu trúc tốt, ô yếu và đòn chiến thuật.',
  },
  {
    id: 'rival',
    label: 'THE RIVAL',
    title: 'Đối Thủ Kiêu Ngạo',
    description: 'Khiêu khích tinh tế mang phong thái dark fantasy khi bạn mắc sai lầm hoặc bỏ lỡ cơ hội.',
  },
  {
    id: 'mentor',
    label: 'THE MENTOR',
    title: 'Sư Phụ Kaer Morhen',
    description: 'Nhẫn nại chỉ dẫn ý tưởng chiến lược, giải thích vì sao nước đi tốt hay yếu.',
  },
  {
    id: 'raven',
    label: 'THE RAVEN',
    title: 'Hắc Quạ Bí Ẩn',
    description: 'Giọng điệu cổ xưa, huyền bí như sứ giả cánh đen quan sát vận mệnh bàn cờ.',
  },
];

export const BOARD_THEMES: Record<
  BoardThemeId,
  {
    label: string;
    subtitle: string;
    lightSquare: string;
    darkSquare: string;
    rimBg: string;
    coordText: string;
  }
> = {
  'obsidian-stone': {
    label: 'Đá Cổ Obsidian',
    subtitle: 'Bone White & Obsidian Slate',
    lightSquare: '#DDD4C2',
    darkSquare: '#272522',
    rimBg: '#161513',
    coordText: '#A58A56',
  },
  'kaer-morhen': {
    label: 'Pháo Đài Kaer Morhen',
    subtitle: 'Weathered Limestone & Cold Steel',
    lightSquare: '#CFD2D6',
    darkSquare: '#2B3036',
    rimBg: '#17191C',
    coordText: '#B8B8B8',
  },
  'crookback-bog': {
    label: 'Đầm Lầy Crookback',
    subtitle: 'Aged Parchment & Deep Bog Moss',
    lightSquare: '#D6CEB8',
    darkSquare: '#262C24',
    rimBg: '#141713',
    coordText: '#A58A56',
  },
};
