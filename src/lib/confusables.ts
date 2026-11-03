/** 样板内人工核定的易混词对：词形相近或核心义相近，配对必须可解释。
 *  选义/看图题会保留一个干扰项槽位给配对词，制造有教学价值的强干扰。
 *  词对用词头（casefold 后）表示；新增词对直接往数组里加。 */
export const CONFUSABLE_PAIRS: ReadonlyArray<readonly [string, string]> = [
  ["object", "subject"], // 同族相对：物体/对象 ↔ 主题/科目
  ["conduct", "contract"], // 词形相近：执行/行为 ↔ 合同/收缩
  ["address", "account"], // 词形相近：地址/处理 ↔ 账户/解释
  ["content", "context"], // 词形相近：内容/满足 ↔ 语境
  ["maintain", "reserve"], // 核心义相近：维护/保持 ↔ 保留/预订
];

export function confusablePartner(word: string): string | null {
  const w = word.toLowerCase();
  for (const [a, b] of CONFUSABLE_PAIRS) {
    if (w === a) return b;
    if (w === b) return a;
  }
  return null;
}
