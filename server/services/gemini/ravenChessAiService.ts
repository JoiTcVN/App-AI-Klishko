import {generateWithPrimaryAndFallback} from './geminiRuntime.ts';

export type RavenPersonality = 'strategist' | 'rival' | 'mentor' | 'raven';
export type RavenChatMode = 'chat' | 'commentary' | 'explain';

export interface RavenGameContext {
  fen: string;
  pgn?: string;
  historySan: string[];
  turn: 'w' | 'b';
  playerColor?: 'w' | 'b';
  aiColor?: 'w' | 'b';
  aiElo?: number;
  mode?: string;
  status: string;
  lastMove?: string | null;
  stockfishEvalCpWhite?: number | null;
  stockfishBestMove?: string | null;
}

const PERSONALITY_PROMPTS: Record<RavenPersonality, string> = {
  strategist:
    'Bạn là Quân Sư Lạnh Lùng (THE STRATEGIST) tại Raven Chess. Giọng văn sắc bén, súc tích, logic chiến thuật, tập trung vào cấu trúc tốt, ô yếu, cột mở và phối hợp quân.',
  rival:
    'Bạn là Đối Thủ Kiêu Ngạo (THE RIVAL) tại Raven Chess. Giọng văn kiêu hãnh, thách thức tinh tế, sắc sảo kiểu dark fantasy khi bình luận về sai lầm hoặc nước hay của người chơi.',
  mentor:
    'Bạn là Sư Phụ Kaer Morhen (THE MENTOR) tại Raven Chess. Giọng văn điềm tĩnh, chỉ dạy ân cần, giải thích rõ nguyên lý chiến lược để người chơi tiến bộ.',
  raven:
    'Bạn là Hắc Quạ Bí Ẩn (THE RAVEN), sứ giả cánh đen của thế giới The Witcher quan sát bàn cờ. Giọng văn trầm lắng, u tối vừa đủ, giàu hình tượng cổ xưa nhưng vẫn phân tích cờ chính xác.',
};

export async function generateRavenChessResponse(input: {
  mode: RavenChatMode;
  personality: RavenPersonality;
  message?: string;
  gameContext: RavenGameContext;
}): Promise<{reply: string; modelUsed: string; fallbackUsed: boolean}> {
  const personalityPrompt =
    PERSONALITY_PROMPTS[input.personality] ?? PERSONALITY_PROMPTS.strategist;

  const evalSummary =
    typeof input.gameContext.stockfishEvalCpWhite === 'number'
      ? `Đánh giá Stockfish hiện tại (theo phe Trắng): ${(input.gameContext.stockfishEvalCpWhite / 100).toFixed(2)} pawn${
          input.gameContext.stockfishBestMove
            ? `, nước gợi ý engine: ${input.gameContext.stockfishBestMove}`
            : ''
        }.`
      : 'Chưa có chỉ số đánh giá Stockfish kèm theo ở thời điểm này.';

  const systemInstruction = `${personalityPrompt}

QUY TẮC BẮT BUỘC (KHÔNG ĐƯỢC VI PHẠM):
1. Chỉ dựa trên DỮ LIỆU THỰC TẾ của ván cờ được cung cấp (FEN, lịch sử nước đi, lượt đi, màu quân, đánh giá Stockfish nếu có).
2. TUYỆT ĐỐI KHÔNG tự bịa ra nước đi không tồn tại trong lịch sử, không bịa điểm Stockfish khi chưa có, và không khẳng định nước phạm luật.
3. Trong thế giới Raven Chess, phe Trắng là The Witchers (Geralt=Vua, Yennefer=Hậu, Triss/Vesemir=Tượng, Wolf Riders=Mã, Kaer Morhen=Xe, Apprentices=Tốt) và phe Đen là The Monsters (Eredin=Vua, Crones=Hậu, Leshen/Katakan=Tượng, Wild Hunt Riders=Mã, Golem/Cyclops=Xe, Drowners/Ghouls=Tốt). Có thể nhắc nhẹ tên nhân vật cho giàu không khí nhưng luôn nêu ký hiệu cờ chuẩn (ví dụ Nf3, Qxd5) để rõ ràng.
4. Trả lời bằng tiếng Việt tự nhiên, ngắn gọn (2–5 câu cho bình luận/trò chuyện nhanh, hoặc phân tích súc tích 4–7 câu khi được hỏi giải thích sâu).`;

  const movesText =
    input.gameContext.historySan.length > 0
      ? input.gameContext.historySan.slice(-24).join(' ')
      : '(Chưa có nước đi nào)';

  let taskPrompt = '';
  if (input.mode === 'commentary') {
    taskPrompt = `Hãy đưa ra một lời bình luận ngắn gọn (1-2 câu sắc sảo) về nước đi vừa thực hiện: ${input.gameContext.lastMove || 'nước đi mới nhất'}.`;
  } else if (input.mode === 'explain') {
    taskPrompt = `Người chơi yêu cầu giải thích thế cờ hiện tại hoặc nước đi gần nhất (${input.gameContext.lastMove || 'hiện tại'}). ${input.message || ''}`;
  } else {
    taskPrompt = `Câu hỏi từ người chơi: ${input.message || 'Hãy nhận xét thế cờ hiện tại.'}`;
  }

  const prompt = `THÔNG TIN VÁN CỜ THỰC TẾ:
- Chế độ: ${input.gameContext.mode || 'chess'} | Trạng thái: ${input.gameContext.status}
- Lượt hiện tại: ${input.gameContext.turn === 'w' ? 'Trắng (Witchers)' : 'Đen (Monsters)'}
- Phe người chơi: ${input.gameContext.playerColor === 'w' ? 'Trắng' : input.gameContext.playerColor === 'b' ? 'Đen' : 'Không xác định'}
- AI ELO (nếu đấu AI): ${input.gameContext.aiElo ?? 'N/A'}
- Nước gần nhất: ${input.gameContext.lastMove || 'Chưa có'}
- Lịch sử nước gần đây (SAN): ${movesText}
- FEN hiện tại: ${input.gameContext.fen}
- ${evalSummary}

YÊU CẦU:
${taskPrompt}`;

  const result = await generateWithPrimaryAndFallback({
    source: 'chess_raven',
    contents: prompt,
    systemInstruction,
    actionLabel: 'Raven Chess Companion',
  });

  return {
    reply: result.text,
    modelUsed: result.modelUsed,
    fallbackUsed: result.fallbackUsed,
  };
}
