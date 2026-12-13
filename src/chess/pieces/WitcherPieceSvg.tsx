import {useState} from 'react';
import {CUSTOM_PIECE_ASSETS, WITCHER_PIECE_IDENTITIES} from '../assets/witcherPieceManifest';
import {PieceColor, PieceRenderMode, PieceType, WitcherCharacterId} from '../types/chess';

interface WitcherPieceSvgProps {
  slotId: WitcherCharacterId;
  color: PieceColor;
  type: PieceType;
  mode?: PieceRenderMode;
  className?: string;
}

function ClassicPieceGlyph({color, type, className}: {color: PieceColor; type: PieceType; className?: string}) {
  const isWhite = color === 'w';
  const fill = isWhite ? '#E6E0D2' : '#1E1E1E';
  const stroke = isWhite ? '#3D3527' : '#B8B8B8';
  const trim = '#A58A56';

  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {/* Pedestal */}
      <ellipse cx="50" cy="88" rx="30" ry="6" fill={isWhite ? '#B8AE9A' : '#101010'} stroke={trim} strokeWidth="1.5" />
      <rect x="24" y="81" width="52" height="7" rx="2" fill={fill} stroke={stroke} strokeWidth="2" />
      {type === 'k' && (
        <g>
          <path d="M32 81 L36 42 Q50 35 64 42 L68 81 Z" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <path d="M35 42 C24 32, 30 19, 44 26 L50 32 L56 26 C70 19, 76 32, 65 42 Z" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <line x1="50" y1="8" x2="50" y2="25" stroke={trim} strokeWidth="3.5" strokeLinecap="round" />
          <line x1="42" y1="15" x2="58" y2="15" stroke={trim} strokeWidth="3.2" strokeLinecap="round" />
        </g>
      )}
      {type === 'q' && (
        <g>
          <path d="M32 81 L37 44 L63 44 L68 81 Z" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <path d="M32 44 L23 22 L38 33 L50 18 L62 33 L77 22 L68 44 Z" fill={fill} stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="23" cy="20" r="3" fill={trim} />
          <circle cx="50" cy="15" r="3.5" fill={trim} />
          <circle cx="77" cy="20" r="3" fill={trim} />
        </g>
      )}
      {type === 'r' && (
        <g>
          <path d="M33 81 L36 36 L64 36 L67 81 Z" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <path d="M30 36 L30 18 L39 18 L39 25 L46 25 L46 18 L54 18 L54 25 L61 25 L61 18 L70 18 L70 36 Z" fill={fill} stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          <line x1="36" y1="39" x2="64" y2="39" stroke={trim} strokeWidth="2" />
        </g>
      )}
      {type === 'b' && (
        <g>
          <path d="M34 81 C36 60, 38 48, 50 24 C62 48, 64 60, 66 81 Z" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <circle cx="50" cy="18" r="5" fill={trim} stroke={stroke} strokeWidth="1.5" />
          <line x1="45" y1="42" x2="56" y2="31" stroke={trim} strokeWidth="2.5" strokeLinecap="round" />
        </g>
      )}
      {type === 'n' && (
        <g>
          <path d="M32 81 C34 62, 34 45, 42 32 L34 25 L48 16 L60 20 C70 28, 70 42, 60 50 L66 81 Z" fill={fill} stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="47" cy="27" r="2.2" fill={trim} />
        </g>
      )}
      {type === 'p' && (
        <g>
          <path d="M36 81 C38 62, 42 46, 50 40 C58 46, 62 62, 64 81 Z" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <circle cx="50" cy="30" r="10.5" fill={fill} stroke={stroke} strokeWidth="2.2" />
          <rect x="38" y="40" width="24" height="4" rx="2" fill={trim} />
        </g>
      )}
    </svg>
  );
}

function UnifiedPedestal({color, isKing}: {color: PieceColor; isKing?: boolean}) {
  const isWhite = color === 'w';
  return (
    <g>
      {/* Subtle ground shadow */}
      <ellipse cx="50" cy="93.5" rx={isKing ? 34 : 30} ry="4.5" fill="#050505" fillOpacity="0.52" />
      {/* Carved stone base ring */}
      <path
        d={
          isKing
            ? 'M18 88 L23 80 L77 80 L82 88 L76 93 L24 93 Z'
            : 'M21 88 L26 81 L74 81 L79 88 L73 93 L27 93 Z'
        }
        fill={isWhite ? '#CFC7B4' : '#1E1E20'}
        stroke={isWhite ? '#7A6847' : '#555555'}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Metallic bevel rim */}
      <path
        d={isKing ? 'M23 80 L77 80 L79 84 L21 84 Z' : 'M26 81 L74 81 L76 84.5 L24 84.5 Z'}
        fill={isWhite ? '#E6E0D2' : '#2C2C30'}
        stroke="#A58A56"
        strokeWidth="1"
      />
      {/* Faction rune accent */}
      <polygon
        points="50,85 53,88.5 50,92 47,88.5"
        fill={isWhite ? '#A58A56' : '#8F1D1D'}
      />
    </g>
  );
}

export function WitcherPieceSvg({
  slotId,
  color,
  type,
  mode = '2d',
  className = 'h-full w-full',
}: WitcherPieceSvgProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (mode === 'classic') {
    return <ClassicPieceGlyph color={color} type={type} className={className} />;
  }

  const customAsset = CUSTOM_PIECE_ASSETS[slotId]?.image2dUrl;
  if (customAsset && !imgFailed) {
    return (
      <img
        src={customAsset}
        alt={WITCHER_PIECE_IDENTITIES[slotId]?.name ?? slotId}
        onError={() => setImgFailed(true)}
        draggable={false}
        className={`${className} object-contain select-none drop-shadow-[0_4px_6px_rgba(0,0,0,0.6)]`}
      />
    );
  }

  const isWhite = color === 'w';
  const identity = WITCHER_PIECE_IDENTITIES[slotId];
  const variant = identity?.variantIndex ?? 0;

  return (
    <svg
      viewBox="0 0 100 100"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} select-none`}
      aria-label={identity?.name ?? slotId}
    >
      <defs>
        <linearGradient id={`steel-${color}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={isWhite ? '#F2EDE2' : '#70747D'} />
          <stop offset="55%" stopColor={isWhite ? '#B8B8B8' : '#35373D'} />
          <stop offset="100%" stopColor={isWhite ? '#6D6D72' : '#151518'} />
        </linearGradient>
        <linearGradient id={`leather-${color}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={isWhite ? '#554A3E' : '#262220'} />
          <stop offset="100%" stopColor={isWhite ? '#28221D' : '#101010'} />
        </linearGradient>
        <radialGradient id="yennefer-aura" cx="50%" cy="45%" r="50%">
          <stop offset="0%" stopColor="#9333EA" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#9333EA" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="triss-flame" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.85" />
          <stop offset="65%" stopColor="#B91C1C" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#B91C1C" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="eredin-frost" cx="50%" cy="45%" r="50%">
          <stop offset="0%" stopColor="#64748B" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#101010" stopOpacity="0" />
        </radialGradient>
      </defs>

      <UnifiedPedestal color={color} isKing={type === 'k'} />

      {/* ---------------- KING: GERALT OF RIVIA ---------------- */}
      {slotId === 'geralt' && (
        <g>
          {/* Twin Crossed Witcher Swords behind shoulders */}
          <path d="M24 11 L29 14 L58 64 L54 66 Z" fill={`url(#steel-${color})`} stroke="#2B2620" strokeWidth="1" />
          <path d="M76 11 L71 14 L42 64 L46 66 Z" fill={`url(#steel-${color})`} stroke="#2B2620" strokeWidth="1" />
          <rect x="20" y="13" width="10" height="2.4" rx="1" transform="rotate(-32 25 14)" fill="#A58A56" />
          <rect x="70" y="13" width="10" height="2.4" rx="1" transform="rotate(32 75 14)" fill="#A58A56" />
          {/* Flowing cloak */}
          <path d="M31 38 L24 81 L76 81 L69 38 Z" fill="#2A2622" stroke="#181614" strokeWidth="1.4" />
          {/* Armored Torso & Leather Corset */}
          <path d="M35 37 L65 37 L61 62 L39 62 Z" fill={`url(#leather-${color})`} stroke="#A58A56" strokeWidth="1.2" />
          <path d="M35 61 L33 81 L47 81 L50 67 L53 81 L67 81 L65 61 Z" fill="#37332F" stroke="#1F1C18" strokeWidth="1.2" />
          {/* Metal shoulder pauldrons */}
          <path d="M29 41 C31 33, 39 32, 42 38 L37 47 Z" fill={`url(#steel-${color})`} stroke="#38342D" strokeWidth="1.2" />
          <path d="M71 41 C69 33, 61 32, 58 38 L63 47 Z" fill={`url(#steel-${color})`} stroke="#38342D" strokeWidth="1.2" />
          {/* Wolf Medallion */}
          <polygon points="50,41 53.5,45.5 50,50 46.5,45.5" fill="#B8B8B8" stroke="#A58A56" strokeWidth="1" />
          {/* White-haired Head + King Crown */}
          <path d="M40 28 C38 17, 44 12, 50 12 C56 12, 62 17, 60 28 L57 35 L43 35 Z" fill="#E6E0D2" stroke="#5A5346" strokeWidth="1.2" />
          <ellipse cx="50" cy="25" rx="6.2" ry="7.2" fill="#E8DFD1" stroke="#4D4337" strokeWidth="1" />
          {/* Crown circlet */}
          <path d="M42 17 L45 11 L50 15 L55 11 L58 17 Z" fill="#A58A56" stroke="#4E3F22" strokeWidth="1" />
          {/* Scar & Wolf eyes */}
          <line x1="47.5" y1="22" x2="47.5" y2="27.5" stroke="#8F1D1D" strokeWidth="1" />
          <circle cx="47.5" cy="24" r="0.9" fill="#A58A56" />
          <circle cx="52.5" cy="24" r="0.9" fill="#A58A56" />
          {/* Forward drawn silver blade */}
          <path d="M62 46 L78 65 L75 67 L60 49 Z" fill="#E6E0D2" stroke="#454545" strokeWidth="1" />
        </g>
      )}

      {/* ---------------- QUEEN: YENNEFER ---------------- */}
      {slotId === 'yennefer' && (
        <g>
          <circle cx="50" cy="40" r="24" fill="url(#yennefer-aura)" />
          {/* Flowing obsidian gown */}
          <path d="M39 38 C36 55, 29 70, 26 81 L74 81 C71 70, 64 55, 61 38 Z" fill="#18171B" stroke="#B8B8B8" strokeWidth="1.2" />
          {/* Silver bodice filigree */}
          <path d="M41 37 L59 37 L55 54 L45 54 Z" fill="#242229" stroke="#B8B8B8" strokeWidth="1.2" />
          <path d="M45 41 L50 48 L55 41" fill="none" stroke="#E6E0D2" strokeWidth="1.2" />
          {/* Fur/feather collar */}
          <path d="M36 37 Q50 32 64 37 L61 42 Q50 38 39 42 Z" fill="#2E2A36" stroke="#B8B8B8" strokeWidth="1" />
          {/* Raven dark curls */}
          <path d="M40 33 C37 21, 43 14, 50 14 C57 14, 63 21, 60 33 C59 36, 56 38, 55 34 L45 34 C44 38, 41 36, 40 33 Z" fill="#141418" stroke="#52525B" strokeWidth="1" />
          <ellipse cx="50" cy="25" rx="5.5" ry="6.6" fill="#EBE3D5" stroke="#3B352E" strokeWidth="0.9" />
          {/* Obsidian star choker */}
          <polygon points="50,32.5 52,35 50,37.5 48,35" fill="#A58A56" />
          {/* Sorceress Queen tiara */}
          <path d="M43 18 L47 12 L50 16 L53 12 L57 18 Z" fill="#B8B8B8" stroke="#A58A56" strokeWidth="0.9" />
          {/* Violet Arcane Orb */}
          <circle cx="71" cy="41" r="5" fill="#7E22CE" fillOpacity="0.82" stroke="#E9D5FF" strokeWidth="1.1" />
          <path d="M61 43 L68 42" stroke="#EBE3D5" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}

      {/* ---------------- BISHOP: TRISS MERIGOLD ---------------- */}
      {slotId === 'triss' && (
        <g>
          <circle cx="29" cy="38" r="14" fill="url(#triss-flame)" />
          {/* Emerald/Gold Witcher Sorceress Gown */}
          <path d="M38 39 L30 81 L70 81 L62 39 Z" fill="#25352E" stroke="#A58A56" strokeWidth="1.3" />
          <path d="M43 40 L57 40 L55 81 L45 81 Z" fill="#1C2722" stroke="#A58A56" strokeWidth="0.9" />
          {/* High gold collar */}
          <path d="M39 39 L44 33 L56 33 L61 39 Z" fill="#A58A56" stroke="#3B2E17" strokeWidth="1" />
          {/* Auburn hair */}
          <path d="M40 34 C38 20, 44 14, 50 14 C56 14, 62 20, 60 34 Z" fill="#8E341F" stroke="#4D1A0E" strokeWidth="1" />
          <ellipse cx="50" cy="25.5" rx="5.5" ry="6.5" fill="#EBDED0" stroke="#4E3829" strokeWidth="0.9" />
          {/* Flame sigil in hand */}
          <path d="M29 41 C26 35, 30 30, 29 25 C33 29, 34 35, 31 41 Z" fill="#F59E0B" stroke="#8F1D1D" strokeWidth="0.8" />
          <path d="M39 44 L31 41" stroke="#EBDED0" strokeWidth="2.2" strokeLinecap="round" />
          {/* Sorceress Staff */}
          <line x1="69" y1="21" x2="69" y2="81" stroke="#6E5233" strokeWidth="2.3" strokeLinecap="round" />
          <circle cx="69" cy="19" r="3.6" fill="#A58A56" stroke="#FDE68A" strokeWidth="1" />
        </g>
      )}

      {/* ---------------- BISHOP: VESEMIR ---------------- */}
      {slotId === 'vesemir' && (
        <g>
          {/* Heavy veteran cloak & tunic */}
          <path d="M33 41 L27 81 L73 81 L67 41 Z" fill="#3A352F" stroke="#1E1B18" strokeWidth="1.3" />
          <path d="M38 38 L62 38 L59 64 L41 64 Z" fill={`url(#steel-${color})`} stroke="#453D32" strokeWidth="1.2" />
          {/* Heavy iron pauldrons */}
          <path d="M30 43 C32 35, 39 34, 43 40 L38 49 Z" fill="#B8B8B8" stroke="#3F3F46" strokeWidth="1.2" />
          <path d="M70 43 C68 35, 61 34, 57 40 L62 49 Z" fill="#B8B8B8" stroke="#3F3F46" strokeWidth="1.2" />
          {/* Elder silver hair & mustache/beard */}
          <ellipse cx="50" cy="25" rx="6" ry="7" fill="#E4D8C8" stroke="#473D32" strokeWidth="1" />
          <path d="M42 22 C43 14, 57 14, 58 22 C54 19, 46 19, 42 22 Z" fill="#B8B8B8" />
          <path d="M44 29 Q50 35 56 29 L53 36 L47 36 Z" fill="#D1CFCB" stroke="#525252" strokeWidth="0.7" />
          {/* Veteran longsword upright */}
          <path d="M68 18 L71 22 L71 76 L67 76 L67 22 Z" fill="#E6E0D2" stroke="#3F3F46" strokeWidth="1.1" />
          <rect x="63" y="61" width="12" height="2.6" fill="#A58A56" />
        </g>
      )}

      {/* ---------------- KNIGHT: WITCHER WOLF RIDERS ---------------- */}
      {(slotId === 'wolf_rider_1' || slotId === 'wolf_rider_2') && (
        <g>
          {/* Armored Warhorse body */}
          <path
            d={
              variant === 0
                ? 'M26 81 L29 58 C29 51, 37 47, 45 48 L56 46 C61 38, 61 28, 56 24 L64 22 L73 31 L67 36 L67 52 L73 81 L63 81 L60 63 L40 63 L37 81 Z'
                : 'M27 81 L30 57 C31 49, 40 46, 48 47 L58 45 C63 36, 62 27, 54 22 L63 20 L74 28 L68 34 L67 51 L72 81 L62 81 L59 64 L41 64 L38 81 Z'
            }
            fill={variant === 0 ? '#C9C0AE' : '#B8B0A0'}
            stroke="#3B342B"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Horse Silver Armor Caparison */}
          <path d="M34 50 L62 50 L60 65 L35 65 Z" fill="#5A554E" stroke="#A58A56" strokeWidth="1.1" />
          {/* Rider torso & helmet/hood */}
          <path d="M40 49 L42 32 L54 32 L56 49 Z" fill={`url(#leather-${color})`} stroke="#A58A56" strokeWidth="1.1" />
          <circle cx="48" cy="24" r="5.5" fill="#E6E0D2" stroke="#3D362E" strokeWidth="1.2" />
          <path d="M42 23 Q48 15 54 23 Z" fill="#B8B8B8" stroke="#3D362E" strokeWidth="1" />
          {/* Weapon: Sword vs Lance+Shield */}
          {variant === 0 ? (
            <path d="M35 16 L38 19 L45 38 L42 40 Z" fill="#E6E0D2" stroke="#3F3F46" strokeWidth="1" />
          ) : (
            <g>
              <line x1="30" y1="12" x2="43" y2="56" stroke="#A58A56" strokeWidth="2.3" strokeLinecap="round" />
              <polygon points="29,9 33,15 27,16" fill="#E6E0D2" />
              <path d="M46 37 L55 37 L54 48 L50.5 52 L47 48 Z" fill="#B8B8B8" stroke="#A58A56" strokeWidth="1" />
            </g>
          )}
        </g>
      )}

      {/* ---------------- ROOK: KAER MORHEN TOWERS ---------------- */}
      {(slotId === 'kaer_morhen_1' || slotId === 'kaer_morhen_2') && (
        <g>
          {/* Tapered stone bastion tower */}
          <path
            d={
              variant === 0
                ? 'M29 81 L34 34 L66 34 L71 81 Z'
                : 'M27 81 L33 37 L67 37 L73 81 Z'
            }
            fill={`url(#steel-${color})`}
            stroke="#3C362E"
            strokeWidth="1.5"
          />
          {/* Battlements */}
          <path
            d={
              variant === 0
                ? 'M29 34 L29 20 L38 20 L38 26 L45 26 L45 20 L55 20 L55 26 L62 26 L62 20 L71 20 L71 34 Z'
                : 'M28 37 L28 22 L36 22 L36 28 L44 28 L44 18 L56 18 L56 28 L64 28 L64 22 L72 22 L72 37 Z'
            }
            fill="#DED7C7"
            stroke="#3C362E"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Gothic arch & Witcher beacon */}
          <path d="M43 81 L43 58 C43 51, 57 51, 57 58 L57 81 Z" fill="#2A2622" stroke="#A58A56" strokeWidth="1.2" />
          <line x1="34" y1="45" x2="66" y2="45" stroke="#A58A56" strokeWidth="1.3" />
          {/* Signal fire on Kaer Morhen North Bastion */}
          {variant === 0 ? (
            <path d="M50 11 C53 15, 53 19, 50 20 C47 19, 47 15, 50 11 Z" fill="#D97706" stroke="#8F1D1D" strokeWidth="0.8" />
          ) : (
            <polygon points="50,10 53,16 47,16" fill="#A58A56" />
          )}
        </g>
      )}

      {/* ---------------- PAWNS: WITCHER APPRENTICES ---------------- */}
      {slotId.startsWith('apprentice_') && (
        <g>
          {/* Cloak / Tunic */}
          <path d="M35 81 L38 45 L62 45 L65 81 Z" fill={variant % 2 === 0 ? '#4A4338' : '#3E4641'} stroke="#1E1B16" strokeWidth="1.3" />
          {/* Steel breastplate */}
          <path d="M41 46 L59 46 L57 63 L43 63 Z" fill={`url(#steel-${color})`} stroke="#453E33" strokeWidth="1.1" />
          {/* Hood / Trainee Head */}
          <path d="M41 42 C39 27, 44 21, 50 21 C56 21, 61 27, 59 42 Z" fill={variant >= 2 ? '#5A4D3E' : '#CFC6B5'} stroke="#332D25" strokeWidth="1.2" />
          <circle cx="50" cy="31" r="6" fill="#E8DFD0" stroke="#42392E" strokeWidth="1" />
          {/* Weapon variants */}
          {variant === 0 && (
            <path d="M63 32 L66 34 L61 63 L58 62 Z" fill="#E6E0D2" stroke="#3F3F46" strokeWidth="1" />
          )}
          {variant === 1 && (
            <g>
              <circle cx="38" cy="57" r="7.5" fill="#B8B8B8" stroke="#A58A56" strokeWidth="1.4" />
              <line x1="63" y1="36" x2="61" y2="62" stroke="#E6E0D2" strokeWidth="2.4" strokeLinecap="round" />
            </g>
          )}
          {variant === 2 && (
            <g>
              <line x1="67" y1="19" x2="63" y2="80" stroke="#785E3B" strokeWidth="2" />
              <polygon points="67,14 70,21 64,21" fill="#E6E0D2" />
            </g>
          )}
          {variant === 3 && (
            <g>
              <line x1="35" y1="35" x2="43" y2="61" stroke="#E6E0D2" strokeWidth="2.2" strokeLinecap="round" />
              <line x1="65" y1="35" x2="57" y2="61" stroke="#E6E0D2" strokeWidth="2.2" strokeLinecap="round" />
            </g>
          )}
        </g>
      )}

      {/* ---------------- BLACK KING: EREDIN BRÉACC GLAS ---------------- */}
      {slotId === 'eredin' && (
        <g>
          <circle cx="50" cy="40" r="24" fill="url(#eredin-frost)" />
          {/* Tattered obsidian cloak */}
          <path d="M27 39 L22 81 L32 76 L41 81 L50 77 L59 81 L68 76 L78 81 L73 39 Z" fill="#141416" stroke="#4B5563" strokeWidth="1.2" />
          {/* Spiked Ribcage Plate Armor */}
          <path d="M35 37 L65 37 L61 65 L39 65 Z" fill="#232429" stroke="#9CA3AF" strokeWidth="1.2" />
          <path d="M40 43 L50 47 L60 43 M41 50 L50 54 L59 50" stroke="#6B7280" strokeWidth="1.2" fill="none" />
          {/* Jagged Pauldrons */}
          <path d="M25 40 L37 33 L41 44 L29 47 Z" fill="#2C2E35" stroke="#B8B8B8" strokeWidth="1.1" />
          <path d="M75 40 L63 33 L59 44 L71 47 Z" fill="#2C2E35" stroke="#B8B8B8" strokeWidth="1.1" />
          {/* Horned Skull Crown Helm */}
          <path d="M39 24 C32 18, 29 11, 32 7 C35 12, 39 16, 44 19 Z" fill="#18181B" stroke="#B8B8B8" strokeWidth="1.1" />
          <path d="M61 24 C68 18, 71 11, 68 7 C65 12, 61 16, 56 19 Z" fill="#18181B" stroke="#B8B8B8" strokeWidth="1.1" />
          <path d="M43 17 L46 11 L50 15 L54 11 L57 17 L56 34 L44 34 Z" fill="#27272A" stroke="#D1D5DB" strokeWidth="1.1" />
          {/* Skull Visor Eyes */}
          <circle cx="47.5" cy="24.5" r="1.2" fill="#8F1D1D" />
          <circle cx="52.5" cy="24.5" r="1.2" fill="#8F1D1D" />
          {/* Jagged Wild Hunt Greatsword */}
          <path d="M71 18 L75 23 L73 78 L69 78 L69 23 Z" fill="#9CA3AF" stroke="#18181B" strokeWidth="1.2" />
          <rect x="65" y="61" width="12" height="2.6" fill="#8F1D1D" />
        </g>
      )}

      {/* ---------------- BLACK QUEEN: THE CRONES ---------------- */}
      {slotId === 'crones' && (
        <g>
          {/* Eldritch crimson aura */}
          <circle cx="50" cy="40" r="20" fill="#8F1D1D" fillOpacity="0.16" />
          {/* Shrouded Bog Gown */}
          <path d="M36 40 C31 57, 25 69, 25 81 L75 81 C74 69, 68 57, 63 40 Z" fill="#1E1C1A" stroke="#666666" strokeWidth="1.2" />
          <path d="M40 42 L50 65 L60 42" fill="#2D231E" stroke="#8F1D1D" strokeWidth="1.1" />
          {/* Woven Wicker Headpiece Veil */}
          <path d="M39 36 C37 22, 42 12, 50 10 C58 12, 63 22, 61 36 Z" fill="#3B3124" stroke="#A58A56" strokeWidth="1.2" />
          <line x1="41" y1="21" x2="59" y2="21" stroke="#181614" strokeWidth="1.3" />
          <line x1="40" y1="27" x2="60" y2="27" stroke="#181614" strokeWidth="1.3" />
          <circle cx="50" cy="24" r="1.8" fill="#8F1D1D" />
          {/* Crooked Hex Staff */}
          <path d="M68 81 L69 30 C69 23, 75 20, 77 25" fill="none" stroke="#5C4936" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="71" cy="24" r="3.4" fill="#8F1D1D" stroke="#B8B8B8" strokeWidth="0.9" />
          {/* Clawed hand */}
          <path d="M38 45 L28 49" stroke="#8C7E6A" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}

      {/* ---------------- BLACK BISHOP: ANCIENT LESHEN ---------------- */}
      {slotId === 'leshen' && (
        <g>
          {/* Towering Stag Antlers */}
          <path d="M44 21 C34 18, 28 11, 25 6 M33 14 L34 7 M39 17 L41 11" fill="none" stroke="#D6CFC2" strokeWidth="2" strokeLinecap="round" />
          <path d="M56 21 C66 18, 72 11, 75 6 M67 14 L66 7 M61 17 L59 11" fill="none" stroke="#D6CFC2" strokeWidth="2" strokeLinecap="round" />
          {/* Bark & Root Cloaked Body */}
          <path d="M36 42 L28 81 L41 81 L45 68 L50 81 L56 68 L60 81 L72 81 L64 42 Z" fill="#23201C" stroke="#57534E" strokeWidth="1.3" />
          {/* Bleached Stag Skull */}
          <path d="M43 20 L57 20 L54 35 L50 38 L46 35 Z" fill="#E6E0D2" stroke="#3F3F46" strokeWidth="1.1" />
          <circle cx="47" cy="26" r="1.3" fill="#101010" />
          <circle cx="53" cy="26" r="1.3" fill="#101010" />
          {/* Gnarled branch claws + totem staff */}
          <line x1="30" y1="30" x2="31" y2="81" stroke="#4D3E2E" strokeWidth="2.4" />
          <circle cx="30" cy="29" r="3" fill="#8F1D1D" />
        </g>
      )}

      {/* ---------------- BLACK BISHOP: KATAKAN VAMPIRE ---------------- */}
      {slotId === 'katakan' && (
        <g>
          {/* Unfurled Bat Wings */}
          <path d="M43 38 L16 21 L23 48 L35 50 Z" fill="#1B191E" stroke="#666666" strokeWidth="1.2" />
          <path d="M57 38 L84 21 L77 48 L65 50 Z" fill="#1B191E" stroke="#666666" strokeWidth="1.2" />
          {/* Lean Armored Vampire Torso */}
          <path d="M40 36 L60 36 L57 81 L43 81 Z" fill="#262429" stroke="#8F1D1D" strokeWidth="1.2" />
          {/* Pointed Ears & Fanged Face */}
          <path d="M41 20 L36 13 L45 18 Z" fill="#52525B" />
          <path d="M59 20 L64 13 L55 18 Z" fill="#52525B" />
          <ellipse cx="50" cy="24" rx="5.5" ry="7" fill="#5E5D66" stroke="#18181B" strokeWidth="1" />
          <circle cx="48" cy="23" r="1.1" fill="#8F1D1D" />
          <circle cx="52" cy="23" r="1.1" fill="#8F1D1D" />
          {/* Elongated crimson claws */}
          <path d="M39 45 L29 56 M40 48 L32 59" stroke="#B8B8B8" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M61 45 L71 56 M60 48 L68 59" stroke="#B8B8B8" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      )}

      {/* ---------------- BLACK KNIGHT: WILD HUNT RIDERS ---------------- */}
      {(slotId === 'wild_hunt_rider_1' || slotId === 'wild_hunt_rider_2') && (
        <g>
          {/* Spectral Steed */}
          <path
            d="M26 81 L30 57 C31 49, 40 46, 48 48 L58 45 C62 36, 61 27, 55 22 L64 21 L75 30 L68 35 L67 52 L73 81 L63 81 L60 63 L41 63 L38 81 Z"
            fill="#1A1B1F"
            stroke="#71717A"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Bone skull barding */}
          <path d="M57 25 L68 29 L64 35 Z" fill="#D4D4D8" opacity="0.8" />
          {/* Spectral Rider */}
          <path d="M40 49 L42 32 L54 32 L56 49 Z" fill="#27272A" stroke="#B8B8B8" strokeWidth="1.1" />
          <path d="M43 26 L41 14 L46 19 L50 16 L54 19 L59 14 L57 26 Z" fill="#18181B" stroke="#9CA3AF" strokeWidth="1" />
          <circle cx="50" cy="24" r="1.2" fill="#8F1D1D" />
          {variant === 0 ? (
            <line x1="27" y1="12" x2="45" y2="56" stroke="#B8B8B8" strokeWidth="2.1" />
          ) : (
            <path d="M31 15 L36 12 L38 22 L44 48 L41 49 Z" fill="#9CA3AF" stroke="#18181B" strokeWidth="1" />
          )}
        </g>
      )}

      {/* ---------------- BLACK ROOK: GOLEM ---------------- */}
      {slotId === 'golem' && (
        <g>
          {/* Massive Rune Stone Block Body */}
          <path d="M27 81 L25 41 L34 31 L66 31 L75 41 L73 81 L58 81 L55 61 L45 61 L42 81 Z" fill="#2A2B2E" stroke="#6B7280" strokeWidth="1.5" strokeLinejoin="round" />
          {/* Heavy stone head */}
          <rect x="40" y="16" width="20" height="15" rx="2" fill="#35363B" stroke="#71717A" strokeWidth="1.3" />
          {/* Glowing crimson rune on chest & eyes */}
          <polygon points="50,39 55,47 50,55 45,47" fill="none" stroke="#8F1D1D" strokeWidth="2.2" />
          <circle cx="50" cy="47" r="2.2" fill="#B91C1C" />
          <rect x="44" y="22" width="4" height="2" fill="#8F1D1D" />
          <rect x="52" y="22" width="4" height="2" fill="#8F1D1D" />
        </g>
      )}

      {/* ---------------- BLACK ROOK: CYCLOPS ---------------- */}
      {slotId === 'cyclops' && (
        <g>
          {/* Hulking One-Eyed Brute */}
          <path d="M28 81 L31 40 C34 32, 66 32, 69 40 L72 81 L57 81 L54 62 L46 62 L43 81 Z" fill="#34302C" stroke="#78716C" strokeWidth="1.4" />
          {/* Horned skull head */}
          <ellipse cx="50" cy="26" rx="9" ry="8.5" fill="#44403C" stroke="#1C1917" strokeWidth="1.3" />
          <path d="M40 22 L35 16 L43 20 M60 22 L65 16 L57 20" stroke="#B8B8B8" strokeWidth="2" strokeLinecap="round" />
          {/* Single huge crimson eye */}
          <circle cx="50" cy="25.5" r="3.4" fill="#101010" stroke="#B8B8B8" strokeWidth="1" />
          <circle cx="50" cy="25.5" r="1.7" fill="#8F1D1D" />
          {/* Massive Stone Club */}
          <path d="M68 20 L76 22 L71 62 L65 61 Z" fill="#57534E" stroke="#1C1917" strokeWidth="1.2" />
        </g>
      )}

      {/* ---------------- BLACK PAWNS: DROWNERS ---------------- */}
      {slotId.startsWith('drowner_') && (
        <g>
          {/* Dorsal aquatic fins */}
          <path d="M46 25 L50 18 L53 26 L58 23 L56 34 Z" fill="#374151" stroke="#6B7280" strokeWidth="1" />
          {/* Hunched aquatic torso */}
          <path d="M36 81 C37 61, 39 45, 48 39 C58 43, 62 60, 64 81 Z" fill="#263132" stroke="#526061" strokeWidth="1.3" />
          {/* Webbed claws */}
          <path d="M40 49 L30 57 L34 61" fill="none" stroke="#9CA3AF" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M60 49 L70 57 L66 61" fill="none" stroke="#9CA3AF" strokeWidth="1.8" strokeLinecap="round" />
          {/* Elongated Drowner head */}
          <ellipse cx={variant === 0 ? 48 : 52} cy="32" rx="7" ry="6" fill="#324143" stroke="#182021" strokeWidth="1.1" />
          <circle cx={variant === 0 ? 46 : 54} cy="31" r="1.2" fill="#A58A56" />
        </g>
      )}

      {/* ---------------- BLACK PAWNS: GHOULS ---------------- */}
      {slotId.startsWith('ghoul_') && (
        <g>
          {/* Spined hunched back */}
          <path d="M42 29 L46 22 L50 28 L55 21 L58 29" fill="none" stroke="#B8B8B8" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M35 81 C36 60, 39 44, 50 38 C61 44, 64 60, 65 81 Z" fill="#2B1E20" stroke="#6E3B3B" strokeWidth="1.3" />
          {/* Bone claws */}
          <path d="M39 48 L29 58 M61 48 L71 58" stroke="#D6CFC2" strokeWidth="2" strokeLinecap="round" />
          {/* Feral skull face */}
          <ellipse cx="50" cy="33" rx="6.8" ry="6" fill="#4A3234" stroke="#1F1415" strokeWidth="1.1" />
          <circle cx="47.5" cy="32" r="1.2" fill="#8F1D1D" />
          <circle cx="52.5" cy="32" r="1.2" fill="#8F1D1D" />
        </g>
      )}
    </svg>
  );
}
