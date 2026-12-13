import {Note} from '../types/note';

export const NOTES_STORAGE_KEY = 'personal_notes_hellenic_v1';
export const THEME_STORAGE_KEY = 'personal_notes_theme_v1';

export const SEED_NOTES: Note[] = [
  {
    id: 'note-1',
    title: 'Suy ngẫm về sự tĩnh lặng của Marcus Aurelius',
    content:
      'Người ta tìm kiếm nơi ẩn náu ở đồng quê, bên bờ biển hay trên những đỉnh núi. Nhưng chẳng nơi nào tĩnh tại và tự do hơn chính tâm trí của bản thân.\n\nKhi viết ghi chú mỗi sáng, hãy giữ câu chữ ngắn gọn, trung thực và loại bỏ những xao nhãng không cần thiết. Sự minh triết bắt đầu từ việc quan sát suy nghĩ mà không phán xét.',
    folder: 'philosophy',
    tags: ['khắc-kỷ', 'tĩnh-lặng', 'buổi-sáng'],
    pinned: true,
    archived: false,
    trashed: false,
    createdAt: '2026-12-08T08:15:00.000Z',
    updatedAt: '2026-12-12T07:30:00.000Z',
  },
  {
    id: 'note-2',
    title: 'Tỷ lệ vàng và nhịp điệu trong kiến trúc Hy Lạp cổ',
    content:
      'Đền Parthenon không chỉ đẹp nhờ đá cẩm thạch trắng mà nhờ những đường cong tinh tế đánh lừa thị giác — stylobate hơi vồng lên để tạo cảm giác vững chãi tuyệt đối.\n\nÁp dụng vào thiết kế không gian làm việc: khoảng trắng chính là nhịp thở giữa các khối thông tin. Ít nhưng sâu sắc luôn chiến thắng sự phô trương.',
    folder: 'ideas',
    tags: ['kiến-trúc', 'tỷ-lệ-vàng', 'thẩm-mỹ'],
    pinned: true,
    archived: false,
    trashed: false,
    createdAt: '2026-12-09T14:20:00.000Z',
    updatedAt: '2026-12-11T19:45:00.000Z',
  },
  {
    id: 'note-3',
    title: 'Ghi chép đọc sách: Symposium — Plato',
    content:
      'Trong đối thoại của Plato, tri thức không phải là thứ được rót từ một chiếc bình đầy sang chiếc bình rỗng, mà là tia lửa được thắp lên qua cuộc trò chuyện chân thành.\n\nĐiểm cần lưu ý:\n- Đặt câu hỏi đúng quan trọng hơn tìm câu trả lời nhanh\n- Phân biệt giữa ý kiến nhất thời (doxa) và hiểu biết sâu sắc (episteme)',
    folder: 'reading',
    tags: ['plato', 'đọc-sách', 'triết-học'],
    pinned: false,
    archived: false,
    trashed: false,
    createdAt: '2026-12-06T20:00:00.000Z',
    updatedAt: '2026-12-10T21:10:00.000Z',
  },
  {
    id: 'note-4',
    title: 'Nhật ký chiều thứ Sáu bên tách trà ô long',
    content:
      'Hôm nay hoàn thành xong bản phác thảo cho dự án mới. Ánh nắng cuối chiều hắt qua rèm vải lanh tạo nên mảng sáng vàng dịu trên mặt bàn gỗ.\n\nDanh sách nhỏ cho cuối tuần:\n1. Dọn lại kệ sách và phân loại các bản ghi chép cũ\n2. Đi bộ 45 phút không mang điện thoại\n3. Đọc nốt chương cuối cuốn Lịch sử Nghệ thuật Cổ đại',
    folder: 'journal',
    tags: ['nhật-ký', 'thói-quen', 'chậm-lại'],
    pinned: false,
    archived: false,
    trashed: false,
    createdAt: '2026-12-05T17:10:00.000Z',
    updatedAt: '2026-12-09T17:40:00.000Z',
  },
  {
    id: 'note-5',
    title: 'Ý tưởng bộ sưu tập ghi chú theo chủ đề bốn mùa',
    content:
      'Mỗi mùa có một bảng màu và nhịp điệu riêng: mùa thu gắn với giấy ngà và mực nâu sepia, mùa đông hợp với nền đá obsidian trầm tĩnh điểm ánh vàng đồng.\n\nCó thể tổ chức thư mục theo dòng thời gian kết hợp thẻ chủ đề để dễ dàng tra cứu lại mạch tư duy sau nhiều tháng.',
    folder: 'ideas',
    tags: ['sắp-xếp', 'lưu-trữ', 'ý-tưởng'],
    pinned: false,
    archived: false,
    trashed: false,
    createdAt: '2026-12-02T10:00:00.000Z',
    updatedAt: '2026-12-07T11:25:00.000Z',
  },
  {
    id: 'note-6',
    title: 'Trích dẫn Heraclitus về sự vận động',
    content:
      '"Không ai tắm hai lần trên cùng một dòng sông."\n\nMọi trạng thái đều đang chuyển dịch nhẹ nhàng. Điều quan trọng không phải là níu giữ một khoảnh khắc bất biến, mà là rèn luyện sự linh hoạt và vững tâm giữa dòng chảy ấy.',
    folder: 'philosophy',
    tags: ['heraclitus', 'trích-dẫn'],
    pinned: false,
    archived: true,
    trashed: false,
    createdAt: '2026-11-28T09:00:00.000Z',
    updatedAt: '2026-12-01T15:00:00.000Z',
  },
];

export function loadInitialNotes(): Note[] {
  if (typeof window === 'undefined') {
    return SEED_NOTES;
  }

  try {
    const raw =
      window.localStorage.getItem(NOTES_STORAGE_KEY) ??
      window.localStorage.getItem('personal_notes') ??
      window.localStorage.getItem('notes');

    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {
    // Fallback safely to seed notes if storage is unreadable
  }

  return SEED_NOTES;
}

export function saveNotesToStorage(notes: Note[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // Ignore storage quota issues gracefully
  }
}
