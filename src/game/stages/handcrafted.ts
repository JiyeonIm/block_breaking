// 초반 수작업 Stage 배치. 문자 격자(10열)로 정의한다.
//   '.' 빈칸   'N' 일반 블록   'S' 강화 블록(hp 2)   'X' 장애물   'I' 아이템 블록(일반 블록 + 아이템)
// 도입 순서: 일반 → (아이템) → 강화 → 장애물. 패턴: 단순 격자 → 체커 → 피라미드 → 줄무늬+장애물 → 장애물 벽.

export const HANDCRAFTED_STAGES: string[][] = [
  // Stage 1: 일반 블록만, 단순 격자
  [
    'NNNNNNNNNN',
    'NNINNNNINN',
    'NNNNNNNNNN',
    'NINNNNNNIN',
  ],
  // Stage 2: 체커 패턴
  [
    'N.N.N.N.N.',
    '.N.I.N.N.N',
    'N.N.N.I.N.',
    '.N.N.N.N.N',
    'N.I.N.N.N.',
  ],
  // Stage 3: 피라미드 + 강화 블록 첫 등장
  [
    '....SS....',
    '...SNNS...',
    '..NNIINN..',
    '.NNNNNNNN.',
    'NNINNNNINN',
  ],
  // Stage 4: 강화 블록 줄무늬 + 장애물 첫 등장
  [
    'SSSSSSSSSS',
    'NNINNNNINN',
    'XX.NNNN.XX',
    'NNNNNNNNNN',
    'SNNINNINNS',
  ],
  // Stage 5: 장애물 벽(가운데 통로) + 강화/일반 혼합
  [
    'NNNNNNNNNN',
    'SSNNIINNSS',
    'XXXX..XXXX',
    'NNINNNNINN',
    'SNNNIINNNS',
  ],
]
