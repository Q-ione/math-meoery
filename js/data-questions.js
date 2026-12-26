/* 浙江专升本高等数学题库 - 全书500题（PDF视觉识别+人工解题，已去重）
 * type: 'choice' 选择题 | 'fill' 填空题 | 'solve' 解答/证明题
 * no: 原始题号（补充题无此字段）
 * answer: 选择题为选项字母，其余为答案文本
 * difficulty: 1基础 2中等 3较难
 */
const QUESTION_BANK = [
  {
    "no": 1,
    "chapter": 1,
    "kp": "k1",
    "type": "fill",
    "difficulty": 1,
    "stem": "求函数 y=√(3x+2) 的定义域______",
    "answer": "[−2/3, +∞)",
    "analysis": "偶次根号要求被开方数非负：3x+2≥0，解得 x≥−2/3，故定义域为 [−2/3, +∞)。",
    "id": "q1"
  },
  {
    "no": 2,
    "chapter": 1,
    "kp": "k1",
    "type": "fill",
    "difficulty": 1,
    "stem": "求函数 y=1/x − √(1−x²) 的定义域______",
    "answer": "[−1,0)∪(0,1]",
    "analysis": "分式要求 x≠0；根号要求 1−x²≥0 即 −1≤x≤1。取交集得 [−1,0)∪(0,1]。",
    "id": "q2"
  },
  {
    "no": 3,
    "chapter": 1,
    "kp": "k1",
    "type": "fill",
    "difficulty": 2,
    "stem": "求函数 y=√(ln((5x−x²)/4)) 的定义域______",
    "answer": "[1,4]",
    "analysis": "需 ln((5x−x²)/4)≥0，即 (5x−x²)/4≥1，化为 x²−5x+4≤0，即 (x−1)(x−4)≤0，解得 1≤x≤4。此时 5x−x²>0 自动满足，故定义域为 [1,4]。",
    "id": "q3"
  },
  {
    "no": 4,
    "chapter": 1,
    "kp": "k1",
    "type": "fill",
    "difficulty": 1,
    "stem": "求函数 y=√(sin x) 的连续区间______",
    "answer": "[2kπ, (2k+1)π]（k∈Z）",
    "analysis": "偶次根号要求 sin x≥0，即 2kπ≤x≤(2k+1)π（k∈Z）。在这些闭区间上 sin x 连续且非负，故连续区间为 [2kπ, (2k+1)π]，k∈Z。",
    "id": "q4"
  },
  {
    "no": 5,
    "chapter": 1,
    "kp": "k1",
    "type": "fill",
    "difficulty": 2,
    "stem": "设函数 f(x)=e^x，f[φ(x)]=1−x，且 φ(x)≥0，求 φ(x) 的定义域______",
    "answer": "(−∞,0]",
    "analysis": "由 e^{φ(x)}=1−x 得 φ(x)=ln(1−x)。又 φ(x)≥0 即 ln(1−x)≥0，得 1−x≥1，即 x≤0。故 φ(x) 的定义域为 (−∞,0]。",
    "id": "q5"
  },
  {
    "no": 6,
    "chapter": 1,
    "kp": "k1",
    "type": "fill",
    "difficulty": 1,
    "stem": "已知 f(x) 的定义域为 [−1,1]，求 f(ln x) 的定义域______",
    "answer": "[1/e, e]",
    "analysis": "由 −1≤ln x≤1，解得 e^{−1}≤x≤e。故定义域为 [1/e, e]。",
    "id": "q6"
  },
  {
    "no": 7,
    "chapter": 1,
    "kp": "k1",
    "type": "fill",
    "difficulty": 2,
    "stem": "f(x)=(x−1)/(x²−5x+6) + ⁴√(4x+1) 的定义域______",
    "answer": "[−1/4, 2)∪(2,3)∪(3, +∞)",
    "analysis": "四次根号要求 4x+1≥0，即 x≥−1/4；分母 x²−5x+6=(x−2)(x−3)≠0，即 x≠2,3。取交集得 [−1/4,2)∪(2,3)∪(3,+∞)。",
    "id": "q7"
  },
  {
    "no": 8,
    "chapter": 1,
    "kp": "k1",
    "type": "fill",
    "difficulty": 2,
    "stem": "设 y=f(x) 的定义域为 (0,1)，φ(x)=1−ln x，则 y=f[φ(x)] 的定义域为______",
    "answer": "(1, e)",
    "analysis": "需 0<1−ln x<1，即 0<ln x<1，解得 1<x<e。故定义域为 (1,e)。",
    "id": "q8"
  },
  {
    "no": 9,
    "chapter": 1,
    "kp": "k2",
    "type": "fill",
    "difficulty": 2,
    "stem": "已知 f(x)=sin x，f[φ(x)]=1−x²，则 φ(x)=______，定义域为______",
    "answer": "φ(x)=arcsin(1−x²)，定义域为 [−√2, √2]",
    "analysis": "由 sin[φ(x)]=1−x² 且反正弦主值范围，取 φ(x)=arcsin(1−x²)。需 −1≤1−x²≤1，即 0≤x²≤2，得 −√2≤x≤√2。",
    "id": "q9"
  },
  {
    "no": 10,
    "chapter": 1,
    "kp": "k1",
    "type": "fill",
    "difficulty": 1,
    "stem": "f(x)=√(x+2)/(x−1) + lg(5−2x)，则它的定义域为______",
    "answer": "[−2, 1)∪(1, 5/2)",
    "analysis": "需 x+2≥0（x≥−2），x−1≠0（x≠1），5−2x>0（x<5/2）。取交集得 [−2,1)∪(1,5/2)。",
    "id": "q10"
  },
  {
    "no": 11,
    "chapter": 1,
    "kp": "k3",
    "type": "choice",
    "difficulty": 2,
    "stem": "f(x)=ln(x+√(1+x²))，则函数是（  ）",
    "answer": "C",
    "analysis": "f(−x)=ln(−x+√(1+x²))=ln[1/(x+√(1+x²))]=−ln(x+√(1+x²))=−f(x)，且定义域为 R 关于原点对称，故为奇函数。选 C。",
    "options": [
      "有界函数",
      "偶函数",
      "奇函数",
      "周期函数"
    ],
    "id": "q11"
  },
  {
    "no": 12,
    "chapter": 1,
    "kp": "k3",
    "type": "choice",
    "difficulty": 2,
    "stem": "已知函数 f(x)=x sin³x，则 f(x) 是（  ）",
    "answer": "D",
    "analysis": "x 与 sin³x 均为奇函数，奇函数乘奇函数为偶函数：f(−x)=(−x)(−sin x)³=x sin³x=f(x)。且 x sin³x 无界、非周期。选 D。",
    "options": [
      "有界函数",
      "周期函数",
      "奇函数",
      "偶函数"
    ],
    "id": "q12"
  },
  {
    "no": 13,
    "chapter": 1,
    "kp": "k3",
    "type": "choice",
    "difficulty": 2,
    "stem": "下列函数 f(x)、g(x) 相同的是（  ）",
    "answer": "B",
    "analysis": "B 中 √(x²)=|x|，二者定义域均为 R 且对应法则相同。A 中 g 定义域 x≥0；C 中 f 定义域 x≠0 而 g 定义域 x>0；D 中 g 定义域 [−1,1]。选 B。",
    "options": [
      "f(x)=x，g(x)=(√x)²",
      "f(x)=√(x²)，g(x)=|x|",
      "f(x)=lg x²，g(x)=2lg x",
      "f(x)=x，g(x)=sin(arcsin x)"
    ],
    "id": "q13"
  },
  {
    "no": 14,
    "chapter": 1,
    "kp": "k3",
    "type": "choice",
    "difficulty": 2,
    "stem": "函数 f(x)=sin 3x + tan(x/2) 的周期是（  ）",
    "answer": "B",
    "analysis": "sin 3x 的最小正周期为 2π/3，tan(x/2) 的最小正周期为 π/(1/2)=2π。和的周期为二者周期的最小公倍数：T=3·(2π/3)=2π。选 B。",
    "options": [
      "2π/3",
      "2π",
      "3/2",
      "3π/2"
    ],
    "id": "q14"
  },
  {
    "no": 15,
    "chapter": 1,
    "kp": "k3",
    "type": "fill",
    "difficulty": 2,
    "stem": "f(x) 是以 3 为周期的奇函数，且 f(−1)=−1，则 f(7)=______",
    "answer": "1",
    "analysis": "由周期性 f(7)=f(7−2×3)=f(1)；由奇函数 f(1)=−f(−1)=1。故 f(7)=1。",
    "id": "q15"
  },
  {
    "no": 16,
    "chapter": 1,
    "kp": "k1",
    "type": "fill",
    "difficulty": 2,
    "stem": "设函数 f(x) 的定义域为 [0,1]，则函数 f(√x − 2) 的定义域为______",
    "answer": "[4, 9]",
    "analysis": "需 0≤√x−2≤1，即 2≤√x≤3，两边平方得 4≤x≤9。故定义域为 [4,9]。",
    "id": "q16"
  },
  {
    "no": 17,
    "chapter": 1,
    "kp": "k1",
    "type": "fill",
    "difficulty": 2,
    "stem": "若函数 f(x+1) 的定义域为 [−2,3]，则函数 f(2x−1) 的定义域为______",
    "answer": "[0, 5/2]",
    "analysis": "由 x∈[−2,3] 得 x+1∈[−1,4]，即 f 的定义域为 [−1,4]。令 −1≤2x−1≤4，得 0≤2x≤5，即 0≤x≤5/2。故定义域为 [0,5/2]。",
    "id": "q17"
  },
  {
    "no": 18,
    "chapter": 1,
    "kp": "k1",
    "type": "fill",
    "difficulty": 3,
    "stem": "若函数 f(x+1) 的定义域为 [−2,3]，则函数 f(1/x + 2) 的定义域为______",
    "answer": "(−∞, −1/3]∪[1/2, +∞)",
    "analysis": "f 的定义域为 [−1,4]。令 −1≤1/x+2≤4，即 −3≤1/x≤2。当 x>0 时 1/x≤2 得 x≥1/2；当 x<0 时 1/x≥−3 得 x≤−1/3。故定义域为 (−∞,−1/3]∪[1/2,+∞)。",
    "id": "q18"
  },
  {
    "no": 19,
    "chapter": 1,
    "kp": "k2",
    "type": "fill",
    "difficulty": 1,
    "stem": "函数 y=10^x + 2 的反函数是______",
    "answer": "y=lg(x−2)（x>2）",
    "analysis": "由 y=10^x+2 得 10^x=y−2，故 x=lg(y−2)。互换 x、y 得反函数 y=lg(x−2)，其定义域为原函数值域 (2,+∞)。",
    "id": "q19"
  },
  {
    "no": 20,
    "chapter": 1,
    "kp": "k2",
    "type": "fill",
    "difficulty": 2,
    "stem": "函数 y=√(π + 4 arcsin x) 的反函数是______",
    "answer": "y=sin((x²−π)/4)，x∈[0, √(3π)]",
    "analysis": "由 y²=π+4arcsin x 得 arcsin x=(y²−π)/4，故 x=sin((y²−π)/4)。原函数定义域需 arcsin x≥−π/4 即 x∈[−√2/2,1]，值域为 [0,√(3π)]，故反函数为 y=sin((x²−π)/4)，x∈[0,√(3π)]。",
    "id": "q20"
  },
  {
    "no": 21,
    "chapter": 1,
    "kp": "k2",
    "type": "solve",
    "difficulty": 3,
    "stem": "求 f(x)={3x+1, −3≤x<0; 3^x, 0≤x<1; x²+2, 1≤x≤3} 的定义域和反函数。",
    "answer": "定义域 [−3,3]；反函数 f⁻¹(x)={x/3 − 1/3, −8≤x<1; log₃x, 1≤x<3; √(x−2), 3≤x≤11}",
    "analysis": "定义域为 [−3,3]。第一段 x∈[−3,0) 时 y=3x+1∈[−8,1)，反解 x=(y−1)/3；第二段 x∈[0,1) 时 y=3^x∈[1,3)，反解 x=log₃y；第三段 x∈[1,3] 时 y=x²+2∈[3,11]，反解 x=√(y−2)。三段值域互不重叠，故反函数为 f⁻¹(x)=(x−1)/3（−8≤x<1）、log₃x（1≤x<3）、√(x−2)（3≤x≤11）。",
    "id": "q21"
  },
  {
    "no": 22,
    "chapter": 1,
    "kp": "k2",
    "type": "solve",
    "difficulty": 2,
    "stem": "求函数 y={x−1, x∈(−∞,0); x², x∈[0,+∞)} 的反函数。",
    "answer": "y=x+1（x<−1）；y=√x（x≥0）",
    "analysis": "当 x<0 时 y=x−1<−1，反解 x=y+1；当 x≥0 时 y=x²≥0，反解 x=√y。故反函数为 y=x+1（x<−1）与 y=√x（x≥0）。",
    "id": "q22"
  },
  {
    "no": 23,
    "chapter": 1,
    "kp": "k2",
    "type": "solve",
    "difficulty": 2,
    "stem": "已知函数 f(x−1)=x²−4x，求函数 f(x)、f(2x+1) 的解析式。",
    "answer": "f(x)=x²−2x−3；f(2x+1)=4x²−4",
    "analysis": "令 t=x−1 则 x=t+1，f(t)=(t+1)²−4(t+1)=t²−2t−3，即 f(x)=x²−2x−3。于是 f(2x+1)=(2x+1)²−2(2x+1)−3=4x²−4。",
    "id": "q23"
  },
  {
    "no": 24,
    "chapter": 1,
    "kp": "k2",
    "type": "solve",
    "difficulty": 3,
    "stem": "设 f(x)={e^x, x<1; x, x≥1}，φ(x)={x+2, x<0; x²−1, x≥0}，求 f[φ(x)]。",
    "answer": "f[φ(x)]={e^{x+2}, x<−2; x+2, −2≤x<0; e^{x²−1}, 0≤x<1; x²−1, x≥1}",
    "analysis": "当 x<0 时 φ=x+2：若 x<−2 则 φ<0，f(φ)=e^{φ}=e^{x+2}；若 −2≤x<0 则 0≤φ<2，f(φ)=φ=x+2。当 x≥0 时 φ=x²−1：若 0≤x<1 则 −1≤φ<0，f(φ)=e^{x²−1}；若 x≥1 则 φ≥0，f(φ)=x²−1。",
    "id": "q24"
  },
  {
    "no": 25,
    "chapter": 1,
    "kp": "k2",
    "type": "solve",
    "difficulty": 2,
    "stem": "设 f(x)={2x, x<0; x, x≥0}，g(x)={5x, x<0; −3x, x≥0}，求 f[g(x)]。",
    "answer": "f[g(x)]={10x, x<0; −3x, x≥0}",
    "analysis": "当 x<0 时 g=5x<0，f(g)=2g=10x；当 x≥0 时 g=−3x≤0，f(g)=g=−3x（g=0 时 f(0)=0 也符合）。故 f[g(x)]=10x（x<0）、−3x（x≥0）。",
    "id": "q25"
  },
  {
    "no": 26,
    "chapter": 1,
    "kp": "k2",
    "type": "solve",
    "difficulty": 2,
    "stem": "设 f(sin(x/2))=1+cos x，求 f(x)。",
    "answer": "f(x)=2−2x²，x∈[−1,1]",
    "analysis": "1+cos x=2−2sin²(x/2)。令 t=sin(x/2)∈[−1,1]，则 f(t)=2−2t²，即 f(x)=2−2x²，定义域 [−1,1]。",
    "id": "q26"
  },
  {
    "no": 27,
    "chapter": 1,
    "kp": "k4",
    "type": "choice",
    "difficulty": 1,
    "stem": "若 lim(n→∞) a_n = k，则 lim(n→∞) a_{2n} =（  ）",
    "answer": "A",
    "analysis": "数列收敛则任意子列收敛且极限相同，{a_{2n}} 是 {a_n} 的子列，故极限为 k。选 A。",
    "options": [
      "k",
      "2k",
      "∞",
      "不存在"
    ],
    "id": "q27"
  },
  {
    "no": 28,
    "chapter": 1,
    "kp": "k4",
    "type": "choice",
    "difficulty": 2,
    "stem": "lim(x→x₀) f(x)=A，则 f(x) 在 x₀ 处（  ）",
    "answer": "D",
    "analysis": "极限存在只要求去心邻域内有定义，与 x₀ 处是否有定义、是否等于 A 无关。选 D。",
    "options": [
      "一定有定义",
      "一定无定义",
      "有定义且 f(x₀)=A",
      "不一定有定义"
    ],
    "id": "q28"
  },
  {
    "no": 29,
    "chapter": 1,
    "kp": "k4",
    "type": "choice",
    "difficulty": 2,
    "stem": "下列各式中的极限存在的是（  ）",
    "answer": "C",
    "analysis": "A 中 sin x 无限振荡，极限不存在；B 中 x→0⁻ 得 0、x→0⁺ 得 +∞，不存在；C 中分子分母同除 x² 得 2/3，存在；D 中左右极限分别为 −∞ 与 +∞，不存在。选 C。",
    "options": [
      "lim(x→∞) sin x",
      "lim(x→0) e^{1/x}",
      "lim(x→∞) (2x²+5x)/(3x²−1)",
      "lim(x→0) 1/(2^x − 1)"
    ],
    "id": "q29"
  },
  {
    "no": 30,
    "chapter": 1,
    "kp": "k4",
    "type": "choice",
    "difficulty": 1,
    "stem": "若 lim(x→0) f(x)=A，下列说法正确的是（  ）",
    "answer": "D",
    "analysis": "极限存在的充要条件是左右极限都存在且相等，且都等于 A。故选 D。",
    "options": [
      "lim(x→0⁻) f(x) 不存在",
      "lim(x→0⁺) f(x) 不存在",
      "lim(x→0⁻) f(x) 和 lim(x→0⁺) f(x) 都存在，但不相等",
      "lim(x→0⁻) f(x)=lim(x→0⁺) f(x)=A"
    ],
    "id": "q30"
  },
  {
    "no": 31,
    "chapter": 1,
    "kp": "k4",
    "type": "choice",
    "difficulty": 2,
    "stem": "lim(x→0) 1/(2 + 3^{1/x}) 的结果是（  ）",
    "answer": "D",
    "analysis": "x→0⁺ 时 3^{1/x}→+∞，极限为 0；x→0⁻ 时 3^{1/x}→0，极限为 1/2。左右极限不相等，故极限不存在。选 D。",
    "options": [
      "0",
      "1/2",
      "1/5",
      "不存在"
    ],
    "id": "q31"
  },
  {
    "no": 32,
    "chapter": 1,
    "kp": "k4",
    "type": "choice",
    "difficulty": 2,
    "stem": "下列极限正确的是（  ）",
    "answer": "C",
    "analysis": "A：sin(x²)/x ~ x²/x=x→0；B：sin(x²−1)/(x−1) ~ (x²−1)/(x−1)=x+1→2；C：令 t=1/x，x sin(1/x)=sin t/t→1，正确；D：x sin(1/x)→0（无穷小乘有界量）。选 C。",
    "options": [
      "lim(x→0) sin(x²)/x = 1",
      "lim(x→1) sin(x²−1)/(x−1) = 1",
      "lim(x→∞) x sin(1/x) = 1",
      "lim(x→0) x sin(1/x) = 1"
    ],
    "id": "q32"
  },
  {
    "no": 33,
    "chapter": 1,
    "kp": "k4",
    "type": "choice",
    "difficulty": 2,
    "stem": "lim(x→∞) x sin(1/(kx)) =（  ）",
    "answer": "B",
    "analysis": "x sin(1/(kx))=(1/k)·[kx·sin(1/(kx))]→(1/k)·1=1/k。选 B。",
    "options": [
      "k",
      "1/k",
      "1",
      "无穷大量"
    ],
    "id": "q33"
  },
  {
    "no": 34,
    "chapter": 1,
    "kp": "k4",
    "type": "choice",
    "difficulty": 2,
    "stem": "下列结果正确的是（  ）",
    "answer": "D",
    "analysis": "这是 1^∞ 型：lim(x→0)(1+x/4)^{1/x}=e^{lim (1/x)·(x/4)}=e^{1/4}。选 D。",
    "options": [
      "lim(x→0) (1+x/4)^{1/x} = e",
      "lim(x→0) (1+x/4)^{1/x} = e⁴",
      "lim(x→0) (1+x/4)^{1/x} = e^{−4}",
      "lim(x→0) (1+x/4)^{1/x} = e^{1/4}"
    ],
    "id": "q34"
  },
  {
    "no": 35,
    "chapter": 1,
    "kp": "k4",
    "type": "choice",
    "difficulty": 2,
    "stem": "已知 lim(x→0) (ax²+b)/(x sin x) = 2，则（  ）",
    "answer": "A",
    "analysis": "分母 x sin x ~ x²→0。极限存在且非零，分子必须 b=0；此时极限 =a·x²/x²=a=2。故 a=2,b=0，选 A。",
    "options": [
      "a=2, b=0",
      "a=1, b=1",
      "a=2, b=1",
      "a=−2, b=0"
    ],
    "id": "q35"
  },
  {
    "no": 36,
    "chapter": 1,
    "kp": "k4",
    "type": "choice",
    "difficulty": 2,
    "stem": "lim(x→∞) (2x³−3x²+1)/((x−1)(4x^n+7)) = 1/2，则 n =（  ）",
    "answer": "B",
    "analysis": "分子最高次 3，分母最高次 n+1。极限为非零常数需 n+1=3 即 n=2，此时领导系数比 2/4=1/2 符合。选 B。",
    "options": [
      "1",
      "2",
      "3",
      "0"
    ],
    "id": "q36"
  },
  {
    "no": 37,
    "chapter": 1,
    "kp": "k5",
    "type": "choice",
    "difficulty": 2,
    "stem": "设 f(x)=∫₀^x (sin t)/t dt，g(x)=∫₀^{sin x} (1+t)^{1/t} dt，则当 x→0 时，f(x) 是 g(x) 的（  ）",
    "answer": "C",
    "analysis": "f(x)~x；被积函数 (1+t)^{1/t}→e，故 g(x)~e·sin x~e x。f/g→1/e≠0,1，为同阶但不等价无穷小。选 C。",
    "options": [
      "低阶无穷小",
      "高阶无穷小",
      "同阶但不等价",
      "等价"
    ],
    "id": "q37"
  },
  {
    "no": 38,
    "chapter": 1,
    "kp": "k5",
    "type": "choice",
    "difficulty": 1,
    "stem": "当 x→0 时，(sec x −1) 是 x²/2 的（  ）",
    "answer": "D",
    "analysis": "sec x−1=(1−cos x)/cos x ~ (x²/2)/1=x²/2，比值为 1，故等价。选 D。",
    "options": [
      "低阶",
      "高阶",
      "同阶但不等价",
      "等价"
    ],
    "id": "q38"
  },
  {
    "no": 39,
    "chapter": 1,
    "kp": "k5",
    "type": "choice",
    "difficulty": 2,
    "stem": "设 f(x)=2^x+3^x−2，则当 x→0 时（  ）",
    "answer": "B",
    "analysis": "2^x=1+x ln2+o(x)，3^x=1+x ln3+o(x)，故 f(x)=x(ln2+ln3)+o(x)=x ln6+o(x)。f(x)/x→ln6≠0,1，为同阶但非等价无穷小。选 B。",
    "options": [
      "f(x) 是 x 的等价无穷小",
      "f(x) 是 x 的同阶但非等价无穷小",
      "f(x) 是 x 的低阶无穷小",
      "f(x) 是 x 的高阶无穷小"
    ],
    "id": "q39"
  },
  {
    "no": 40,
    "chapter": 1,
    "kp": "k5",
    "type": "choice",
    "difficulty": 2,
    "stem": "当 x→0⁺ 时，f(x)=√(1+x^a) −1 是 x 的高阶无穷小，则（  ）",
    "answer": "A",
    "analysis": "√(1+x^a)−1 ~ x^a/2。它是 x 的高阶无穷小需 (x^a/2)/x=x^{a−1}/2→0，即 a−1>0，故 a>1。选 A。",
    "options": [
      "a>1",
      "a>0",
      "a 为任意实数",
      "a<1"
    ],
    "id": "q40"
  },
  {
    "no": 41,
    "chapter": 1,
    "kp": "k4",
    "type": "choice",
    "difficulty": 2,
    "stem": "设 lim(x→0) ((1+x)(1+2x)(1+3x)+a)/x = 6，则 a 的值为（  ）",
    "answer": "A",
    "analysis": "分母→0，极限有限需分子在 x=0 为 0：1+a=0，a=−1。此时 (1+x)(1+2x)(1+3x)=1+6x+O(x²)，分子=6x+O(x²)，极限为 6，符合。选 A。",
    "options": [
      "−1",
      "1",
      "2",
      "3"
    ],
    "id": "q41"
  },
  {
    "no": 42,
    "chapter": 1,
    "kp": "k5",
    "type": "choice",
    "difficulty": 3,
    "stem": "当 x→0 时，(1−cos x)ln(1+x²) 是比 x sin x^n 高阶的无穷小，而 x sin x^n 是比 e^{x²}−1 高阶的无穷小，则正整数 n 等于（  ）",
    "answer": "B",
    "analysis": "(1−cos x)ln(1+x²)~(x²/2)·x²=x⁴/2；x sin x^n ~ x·x^n=x^{n+1}；e^{x²}−1~x²。由 x⁴ 比 x^{n+1} 高阶得 4>n+1 即 n<3；由 x^{n+1} 比 x² 高阶得 n+1>2 即 n>1。故 n=2。选 B。",
    "options": [
      "1",
      "2",
      "3",
      "4"
    ],
    "id": "q42"
  },
  {
    "no": 43,
    "chapter": 1,
    "kp": "k4",
    "type": "fill",
    "difficulty": 2,
    "stem": "lim(x→1) sin(1−x)/((x²−1)(x+3)) = ______",
    "answer": "−1/8",
    "analysis": "sin(1−x) ~ 1−x=−(x−1)；(x²−1)(x+3)=(x−1)(x+1)(x+3)~8(x−1)。故极限 = −(x−1)/(8(x−1))=−1/8。",
    "id": "q43"
  },
  {
    "no": 44,
    "chapter": 1,
    "kp": "k4",
    "type": "fill",
    "difficulty": 2,
    "stem": "lim(n→∞) (2^n + 3^n + 7^n)/((−5)^n + 7^n) = ______",
    "answer": "1",
    "analysis": "分子分母同除 7^n：分子 (2/7)^n+(3/7)^n+1→1；分母 (−5/7)^n+1→1。故极限为 1。",
    "id": "q44"
  },
  {
    "no": 45,
    "chapter": 1,
    "kp": "k4",
    "type": "fill",
    "difficulty": 1,
    "stem": "lim(x→∞) x[ln(2+x) − ln x] = ______",
    "answer": "2",
    "analysis": "x·ln((2+x)/x)=x ln(1+2/x) ~ x·(2/x)=2。故极限为 2。",
    "id": "q45"
  },
  {
    "no": 46,
    "chapter": 1,
    "kp": "k4",
    "type": "fill",
    "difficulty": 2,
    "stem": "lim(x→∞) x[√(x²+2x+5) − (x+1)] = ______",
    "answer": "2",
    "analysis": "有理化：√(x²+2x+5)−(x+1)=[x²+2x+5−(x+1)²]/[√(...)+(x+1)]=4/[√(...)+(x+1)] ~ 4/(2x)=2/x。乘以 x 后极限为 2。",
    "id": "q46"
  },
  {
    "no": 47,
    "chapter": 1,
    "kp": "k4",
    "type": "fill",
    "difficulty": 2,
    "stem": "lim(x→∞) (x²+1)/(x+1) + ax + b = 2，则 a=______，b=______",
    "answer": "a=−1，b=3",
    "analysis": "x²/(1+x) 型：(x²+1)/(x+1)=x−1+2/(x+1)。原式 =(1+a)x+(b−1)+2/(x+1)。极限为 2 需 1+a=0 且 b−1=2，故 a=−1，b=3。",
    "id": "q47"
  },
  {
    "no": 48,
    "chapter": 1,
    "kp": "k4",
    "type": "fill",
    "difficulty": 1,
    "stem": "lim(x→∞) x²(1 − cos(1/x)) = ______",
    "answer": "1/2",
    "analysis": "1−cos(1/x) ~ 1/(2x²)，故 x²·1/(2x²)=1/2。极限为 1/2。",
    "id": "q48"
  },
  {
    "no": 49,
    "chapter": 1,
    "kp": "k4",
    "type": "fill",
    "difficulty": 2,
    "stem": "lim(n→∞) (3n²+5)/(5n+3) · sin(2/n) = ______",
    "answer": "6/5",
    "analysis": "(3n²+5)/(5n+3) ~ 3n/5，sin(2/n) ~ 2/n。乘积 → (3n/5)·(2/n)=6/5。",
    "id": "q49"
  },
  {
    "no": 50,
    "chapter": 1,
    "kp": "k4",
    "type": "fill",
    "difficulty": 2,
    "stem": "lim(x→∞) (x/(1+x))^x = ______",
    "answer": "1/e",
    "analysis": "(x/(1+x))^x=1/(1+1/x)^x→1/e。",
    "id": "q50"
  },
  {
    "no": 51,
    "chapter": 1,
    "kp": "k4",
    "type": "fill",
    "difficulty": 2,
    "stem": "若 lim(n→∞) (1 + 5/n)^{kn} = e^{−10}，则 k = ______",
    "answer": "−2",
    "analysis": "(1+5/n)^{kn}=[(1+5/n)^n]^k→e^{5k}。由 e^{5k}=e^{−10} 得 5k=−10，k=−2。",
    "id": "q51"
  },
  {
    "no": 52,
    "chapter": 1,
    "kp": "k4",
    "type": "fill",
    "difficulty": 1,
    "stem": "lim(x→1) (x²−1)/(2x²−x−1) = ______",
    "answer": "2/3",
    "analysis": "因式分解：(x²−1)/(2x²−x−1)=(x−1)(x+1)/[(x−1)(2x+1)]=(x+1)/(2x+1)，代入 x=1 得 2/3。",
    "id": "q52"
  },
  {
    "no": 53,
    "chapter": 1,
    "kp": "k4",
    "type": "fill",
    "difficulty": 3,
    "stem": "若 lim(x→π) f(x) 存在，且 f(x) = sin x/(x−π) + 2 lim(x→π) f(x)，则 lim(x→π) f(x) = ______",
    "answer": "1",
    "analysis": "设 L=lim(x→π) f(x)。当 x→π 时 sin x/(x−π)→cos π=−1（洛必达或导数定义）。对等式取极限：L=−1+2L，解得 L=1。",
    "id": "q53"
  },
  {
    "no": 54,
    "chapter": 1,
    "kp": "k4",
    "type": "fill",
    "difficulty": 3,
    "stem": "lim(x→0⁻) ( e^{1/x} sin(1/x²) + arcsin x/x ) = ______",
    "answer": "1",
    "analysis": "x→0⁻ 时 1/x→−∞，e^{1/x}→0，而 sin(1/x²) 有界，故 e^{1/x}sin(1/x²)→0；又 arcsin x/x→1。因此极限为 0+1=1。",
    "id": "q54"
  },
  {
    "no": 55,
    "chapter": 1,
    "kp": "k4",
    "type": "fill",
    "difficulty": 2,
    "stem": "lim(x→∞) ((x+a)/(x−a))^x = 9，则 a = ______",
    "answer": "ln 3",
    "analysis": "((x+a)/(x−a))^x=[(1+a/(x−a))^{(x−a)/a}]^{a·x/(x−a)}→e^{2a}。由 e^{2a}=9 得 2a=ln9=2ln3，故 a=ln3。",
    "id": "q55"
  },
  {
    "no": 56,
    "chapter": 1,
    "kp": "k4",
    "type": "fill",
    "difficulty": 2,
    "stem": "已知 lim(x→∞) (x²/(1+x) − ax − b) = 0，则 a=______，b=______",
    "answer": "a=1，b=−1",
    "analysis": "x²/(1+x)=x−1+1/(1+x)。原式=(1−a)x+(−1−b)+1/(1+x)。极限为 0 需 1−a=0 且 −1−b=0，故 a=1，b=−1。",
    "id": "q56"
  },
  {
    "no": 57,
    "chapter": 1,
    "kp": "k4",
    "type": "solve",
    "difficulty": 2,
    "stem": "设 lim(x→−1) (x³−ax²−x+4)/(x+1) 存在且为 A，求 a、A 的值。",
    "answer": "a=4，A=10",
    "analysis": "分母在 x→−1 时趋于 0，极限有限需分子在 x=−1 处为 0：(−1)−a+1+4=4−a=0，得 a=4。此时分子 x³−4x²−x+4=(x−4)(x²−1)=(x−4)(x−1)(x+1)，约分后为 (x−4)(x−1)，代入 x=−1 得 (−5)(−2)=10，即 A=10。",
    "id": "q57"
  },
  {
    "no": 58,
    "chapter": 1,
    "kp": "k4",
    "type": "solve",
    "difficulty": 3,
    "stem": "已知 lim(x→2) (x²−mx+8)/(x²−(2+n)x+2n) = 1/5，求常数 m、n 的值。",
    "answer": "m=6，n=12",
    "analysis": "分母 x²−(2+n)x+2n=(x−2)(x−n)。极限存在有限需分子在 x=2 为 0：4−2m+8=0 得 m=6，分子 =(x−2)(x−4)。于是极限 =(x−4)/(x−n)|_{x=2}=−2/(2−n)=1/5，解得 2−n=−10，n=12。",
    "id": "q58"
  },
  {
    "no": 59,
    "chapter": 1,
    "kp": "k4",
    "type": "solve",
    "difficulty": 3,
    "stem": "设函数 f(x)={(x²−ax+b)/(1−x), x>1; x²+1, x≤1}，且 lim(x→1) f(x) 存在，则 a、b 的值。",
    "answer": "a=4，b=3",
    "analysis": "左极限 x→1⁻ 为 1²+1=2。右极限分子须在 x=1 为 0：1−a+b=0 即 b=a−1。此时分子 x²−ax+a−1=(x−1)(x+1−a)，除以 (1−x) 得 −(x+1−a)，x→1⁺ 时极限为 a−2。令 a−2=2 得 a=4，b=3。",
    "id": "q59"
  },
  {
    "no": 60,
    "chapter": 1,
    "kp": "k4",
    "type": "solve",
    "difficulty": 2,
    "stem": "求 lim(n→∞) (1/(1·2) + 1/(2·3) + ⋯ + 1/(n(n+1)))^n",
    "answer": "1/e",
    "analysis": "裂项：1/[k(k+1)]=1/k−1/(k+1)，前 n 项和为 1−1/(n+1)=n/(n+1)。故原式=lim (n/(n+1))^n=lim 1/(1+1/n)^n=1/e。",
    "id": "q60"
  },
  {
    "no": 61,
    "chapter": 1,
    "kp": "k4",
    "type": "solve",
    "difficulty": 2,
    "stem": "求 lim(x→0) (√(1+x+x²) − 1)/ln(1+x)",
    "answer": "1/2",
    "analysis": "√(1+x+x²)−1 ~ (x+x²)/2 ~ x/2；ln(1+x) ~ x。故极限 =(x/2)/x=1/2。",
    "id": "q61"
  },
  {
    "no": 62,
    "chapter": 1,
    "kp": "k4",
    "type": "solve",
    "difficulty": 3,
    "stem": "求 lim(x→4) (√(2x+1) − 3)/(√(x−2) − √2)",
    "answer": "2√2/3",
    "analysis": "分子有理化得 2(x−4)/(√(2x+1)+3)，分母有理化得 (x−4)/(√(x−2)+√2)。约去 x−4 后为 2(√(x−2)+√2)/(√(2x+1)+3)，代入 x=4 得 2(√2+√2)/(3+3)=4√2/6=2√2/3。",
    "id": "q62"
  },
  {
    "no": 63,
    "chapter": 1,
    "kp": "k4",
    "type": "solve",
    "difficulty": 3,
    "stem": "求 lim(x→0) (√(1+tan x) − √(1+sin x))/(x(1−cos x))",
    "answer": "1/2",
    "analysis": "分子有理化 =(tan x−sin x)/(√(1+tan x)+√(1+sin x)) ~ (tan x−sin x)/2。tan x−sin x=sin x(1−cos x)/cos x ~ x·(x²/2)=x³/2，故分子 ~ x³/4；分母 x(1−cos x) ~ x·x²/2=x³/2。极限 =(x³/4)/(x³/2)=1/2。",
    "id": "q63"
  },
  {
    "no": 64,
    "chapter": 1,
    "kp": "k4",
    "type": "solve",
    "difficulty": 2,
    "stem": "求 lim(x→0) [1/x − ln(1+x)/x²]",
    "answer": "1/2",
    "analysis": "通分得 [x−ln(1+x)]/x²。ln(1+x)=x−x²/2+x³/3−⋯，故分子 =x²/2−x³/3+⋯，除以 x² 后极限为 1/2。",
    "id": "q64"
  },
  {
    "no": 65,
    "chapter": 1,
    "kp": "k4",
    "type": "solve",
    "difficulty": 3,
    "stem": "求 lim(x→0) ∫₀^x (2 sin t + t² cos(1/t)) dt / [(1+cos x)∫₀^x ln(1+t) dt]",
    "answer": "1",
    "analysis": "分子：∫₀^x 2 sin t dt=2(1−cos x)~x²，而 |∫₀^x t²cos(1/t)dt|≤∫₀^x t²dt=x³/3 为更高阶，故分子 ~ x²。分母：(1+cos x)→2，∫₀^x ln(1+t)dt ~ x²/2，故分母 ~ x²。极限为 1。",
    "id": "q65"
  },
  {
    "no": 66,
    "chapter": 1,
    "kp": "k6",
    "type": "choice",
    "difficulty": 1,
    "stem": "函数 f(x) 在点 x₀ 处有定义是函数 f(x) 在点 x₀ 连续的（  ）",
    "answer": "B",
    "analysis": "连续必须在 x₀ 处有定义，故有定义是必要条件；但有定义不能保证极限存在或相等，故不是充分条件。选 B。",
    "options": [
      "充分条件",
      "必要条件",
      "充要条件",
      "既非充分又非必要条件"
    ],
    "id": "q66"
  },
  {
    "no": 67,
    "chapter": 1,
    "kp": "k6",
    "type": "choice",
    "difficulty": 2,
    "stem": "设函数 f(x)={x√(1+2x) 即 (1+2x)^{1/x}, x≠0; k, x=0} 在 x=0 处连续，则 k 等于（  ）",
    "answer": "A",
    "analysis": "lim(x→0)(1+2x)^{1/x}=e^{lim (1/x)·2x}=e²。连续要求 k 等于该极限，故 k=e²。选 A。",
    "options": [
      "e²",
      "e^{−2}",
      "1",
      "0"
    ],
    "id": "q67"
  },
  {
    "no": 68,
    "chapter": 1,
    "kp": "k6",
    "type": "choice",
    "difficulty": 2,
    "stem": "设函数 f(x)={x^a sin(1/x), x>0; 0, x=0} 在 x=0 处右连续，则常数 a 的取值范围为（  ）",
    "answer": "A",
    "analysis": "x→0⁺ 时需 x^a sin(1/x)→0。sin(1/x) 有界，故只需 x^a→0，即 a>0。选 A。",
    "options": [
      "a>0",
      "0<a≤1",
      "a=0",
      "a>1"
    ],
    "id": "q68"
  },
  {
    "no": 69,
    "chapter": 1,
    "kp": "k6",
    "type": "choice",
    "difficulty": 2,
    "stem": "设函数 f(x)={x²+1, x<0; x, 0≤x≤1; 2−x, 1<x≤2}，则 f(x) 在（  ）",
    "answer": "C",
    "analysis": "x=0：左极限=1，右极限=f(0)=0，不相等，间断。x=1：左极限=1，右极限=2−1=1，f(1)=1，连续。选 C。",
    "options": [
      "x=0，x=1 处都间断",
      "x=0，x=1 处都连续",
      "x=0 处间断，x=1 处连续",
      "x=0 处连续，x=1 处间断"
    ],
    "id": "q69"
  },
  {
    "no": 70,
    "chapter": 1,
    "kp": "k6",
    "type": "choice",
    "difficulty": 2,
    "stem": "若函数 f(x)={x²+a, x≥1; cos πx, x<1} 在 R 上连续，则 a 的值为（  ）",
    "answer": "D",
    "analysis": "在 x=1 处连续需 1+a=lim(x→1⁻)cos πx=cos π=−1，故 a=−2。选 D。",
    "options": [
      "0",
      "1",
      "−1",
      "−2"
    ],
    "id": "q70"
  },
  {
    "no": 71,
    "chapter": 1,
    "kp": "k6",
    "type": "choice",
    "difficulty": 1,
    "stem": "函数 f(x)=2/(x−3)，则 x=3 是函数 f(x) 的（  ）",
    "answer": "D",
    "analysis": "x→3 时 f(x)→∞，故 x=3 是无穷间断点（第二类）。选 D。",
    "options": [
      "连续点",
      "可去间断点",
      "跳跃间断点",
      "无穷间断点"
    ],
    "id": "q71"
  },
  {
    "no": 72,
    "chapter": 1,
    "kp": "k6",
    "type": "choice",
    "difficulty": 2,
    "stem": "若 f(x) 是连续函数，且 f(0)=1，f(1)=0，则 lim(x→∞) f(x sin(1/x)) =（  ）",
    "answer": "B",
    "analysis": "x→∞ 时 x sin(1/x)=sin(1/x)/(1/x)→1。由 f 连续，lim f(x sin(1/x))=f(1)=0。选 B。",
    "options": [
      "−1",
      "0",
      "1",
      "不存在"
    ],
    "id": "q72"
  },
  {
    "no": 73,
    "chapter": 1,
    "kp": "k6",
    "type": "choice",
    "difficulty": 2,
    "stem": "f(x)={(√(1+x)−√(1−x))/x, x≠0; k, x=0}，如果 f(x) 在 x=0 处连续，则 k=（  ）",
    "answer": "D",
    "analysis": "x→0 时 (√(1+x)−√(1−x))/x=2x/[x(√(1+x)+√(1−x))]→2/2=1。故 k=1。选 D。",
    "options": [
      "0",
      "2",
      "1/2",
      "1"
    ],
    "id": "q73"
  },
  {
    "no": 74,
    "chapter": 1,
    "kp": "k6",
    "type": "choice",
    "difficulty": 3,
    "stem": "设函数 f(x)=1/(e^{x/(x−1)} − 1)，则（  ）",
    "answer": "D",
    "analysis": "x=0 时分母→0：x→0⁺ 得 f→−∞，x→0⁻ 得 f→+∞，为无穷间断点（第二类）。x=1 时：x→1⁺ 指数→+∞，f→0；x→1⁻ 指数→−∞，f→−1，左右极限均有限但不相等，为跳跃间断点（第一类）。选 D。",
    "options": [
      "x=0，x=1 都是 f(x) 的第一类间断点",
      "x=0，x=1 都是 f(x) 的第二类间断点",
      "x=0 是第一类间断点，x=1 是第二类间断点",
      "x=0 是第二类间断点，x=1 是第一类间断点"
    ],
    "id": "q74"
  },
  {
    "no": 75,
    "chapter": 1,
    "kp": "k6",
    "type": "fill",
    "difficulty": 1,
    "stem": "函数 y=1/(x²−2x−3) 的间断点为______，连续区间为______",
    "answer": "间断点 x=−1 与 x=3；连续区间 (−∞,−1)、(−1,3)、(3,+∞)",
    "analysis": "分母 x²−2x−3=(x−3)(x+1)，在 x=−1 与 x=3 处无定义，为间断点（均为无穷间断点）。其余点连续，连续区间为 (−∞,−1)、(−1,3)、(3,+∞)。",
    "id": "q75"
  },
  {
    "no": 76,
    "chapter": 1,
    "kp": "k6",
    "type": "fill",
    "difficulty": 1,
    "stem": "f(x)=1/(x²−1) 的连续区间是______",
    "answer": "(−∞,−1)、(−1,1)、(1,+∞)",
    "analysis": "分母在 x=±1 处为零，函数在这两点无定义（无穷间断点），其余处连续。故连续区间为 (−∞,−1)、(−1,1)、(1,+∞)。",
    "id": "q76"
  },
  {
    "no": 77,
    "chapter": 1,
    "kp": "k6",
    "type": "solve",
    "difficulty": 2,
    "stem": "设 f(x)={e^{1/(x−1)}, x>0; ln(1+x), −1<x≤0}，指出 f(x) 的间断点，并判断间断点的类型。",
    "answer": "x=0 为跳跃间断点（第一类）；x=1 为无穷间断点（第二类）",
    "analysis": "x=0：左极限 ln(1+0)=0=f(0)，右极限 e^{1/(0−1)}=e^{−1}≠0，左右极限有限不等，为跳跃间断点（第一类）。x=1：左极限 e^{−∞}=0，右极限 e^{+∞}=+∞，为无穷间断点（第二类）。",
    "id": "q77"
  },
  {
    "no": 78,
    "chapter": 1,
    "kp": "k6",
    "type": "solve",
    "difficulty": 2,
    "stem": "求 f(x)=1/ln|x| 的间断点，并指出间断点类型。",
    "answer": "x=0 为可去间断点（第一类）；x=1 与 x=−1 为无穷间断点（第二类）",
    "analysis": "定义域要求 |x|>0 且 ln|x|≠0，即 x≠0,±1。x→0 时 ln|x|→−∞，故 f(x)→0 存在有限，x=0 为可去间断点（第一类）。x→±1 时 ln|x|→0，f(x)→∞，为无穷间断点（第二类）。",
    "id": "q78"
  },
  {
    "no": 79,
    "chapter": 1,
    "kp": "k6",
    "type": "solve",
    "difficulty": 2,
    "stem": "求 f(x)=(2^{1/x} − 1)/(2^{1/x} + 1) 的间断点，并判断间断点的类型。",
    "answer": "x=0 为跳跃间断点（第一类）",
    "analysis": "x=0 处无定义。x→0⁻ 时 2^{1/x}→0，f→(−1)/1=−1；x→0⁺ 时 2^{1/x}→+∞，f→1。左右极限有限但不相等，故 x=0 为跳跃间断点（第一类）。",
    "id": "q79"
  },
  {
    "no": 80,
    "chapter": 1,
    "kp": "k6",
    "type": "solve",
    "difficulty": 2,
    "stem": "求 f(x)=ln x/(x²−3x+2) 的间断点，并判断间断点的类型。",
    "answer": "x=1 为可去间断点（第一类）；x=2 为无穷间断点（第二类）",
    "analysis": "定义域 x>0 且 x≠1,2。x=1：ln x ~ x−1，分母 (x−1)(x−2) ~ −(x−1)，极限为 −1，有限存在，故 x=1 为可去间断点（第一类）。x=2：分子→ln2≠0，分母→0，f→∞，为无穷间断点（第二类）。",
    "id": "q80"
  },
  {
    "no": 81,
    "chapter": 1,
    "kp": "k6",
    "type": "solve",
    "difficulty": 2,
    "stem": "证明方程 4x = 2^x 在区间 (0, 1/2) 内至少有一个实根。",
    "answer": "证明见解析",
    "analysis": "令 F(x)=4x−2^x，F 在 [0,1/2] 上连续。F(0)=−1<0，F(1/2)=2−√2>0。由零点存在定理，存在 ξ∈(0,1/2) 使 F(ξ)=0，即 4ξ=2^ξ，故方程在 (0,1/2) 内至少有一个实根。",
    "id": "q81"
  },
  {
    "no": 82,
    "chapter": 1,
    "kp": "k6",
    "type": "solve",
    "difficulty": 2,
    "stem": "证明方程 x³+x²+3x = −1 至少有一个大于 −1 的负根。",
    "answer": "证明见解析",
    "analysis": "令 F(x)=x³+x²+3x+1，F 在 [−1,0] 上连续。F(−1)=−1+1−3+1=−2<0，F(0)=1>0。由零点存在定理，存在 ξ∈(−1,0) 使 F(ξ)=0，即 ξ³+ξ²+3ξ=−1，此 ξ 即为大于 −1 的负根。",
    "id": "q82"
  },
  {
    "no": 83,
    "chapter": 1,
    "kp": "k6",
    "type": "solve",
    "difficulty": 3,
    "stem": "设 f(x) 在 [a,b] 上连续，x₁, x₂, ⋯, xₙ ∈ [a,b]，若 λ₁, λ₂, ⋯, λₙ > 0，满足 λ₁+λ₂+⋯+λₙ=1。证明：∃ξ∈[a,b]，使得 f(ξ)=λ₁f(x₁)+λ₂f(x₂)+⋯+λₙf(xₙ)。",
    "answer": "证明见解析",
    "analysis": "由闭区间上连续函数的最值定理，f 在 [a,b] 上取得最小值 m 与最大值 M。因 λᵢ>0 且 Σλᵢ=1，有 m=Σλᵢm≤Σλᵢf(xᵢ)≤ΣλᵢM=M。记 c=Σλᵢf(xᵢ)∈[m,M]。由介值定理，存在 ξ∈[a,b] 使 f(ξ)=c，即 f(ξ)=λ₁f(x₁)+⋯+λₙf(xₙ)。",
    "id": "q83"
  },
  {
    "no": 84,
    "chapter": 1,
    "kp": "k6",
    "type": "solve",
    "difficulty": 2,
    "stem": "设 f(x)、g(x) 在 [a,b] 上连续，且 f(a)<g(a)，f(b)>g(b)，证明：至少 ∃ξ∈(a,b)，使得 f(ξ)=g(ξ)。",
    "answer": "证明见解析",
    "analysis": "令 F(x)=f(x)−g(x)，则 F 在 [a,b] 上连续，且 F(a)=f(a)−g(a)<0，F(b)=f(b)−g(b)>0。由零点存在定理，存在 ξ∈(a,b) 使 F(ξ)=0，即 f(ξ)=g(ξ)。",
    "id": "q84"
  },
  {
    "id": "q85",
    "chapter": 1,
    "kp": "k4",
    "type": "fill",
    "difficulty": 1,
    "stem": "求极限 lim(x→0) sin(3x)/x = ______",
    "answer": "3",
    "analysis": "利用第一重要极限：sin(3x)/x = 3·sin(3x)/(3x) → 3×1 = 3。"
  },
  {
    "id": "q86",
    "chapter": 1,
    "kp": "k5",
    "type": "choice",
    "difficulty": 2,
    "stem": "当 x→0 时，与 x 等价的无穷小是（  ）",
    "options": [
      "1 − cos x",
      "tan x",
      "√x",
      "x²"
    ],
    "answer": "B",
    "analysis": "tan x ~ x；而 1−cos x ~ x²/2 是 x 的高阶无穷小，√x 比 x 低阶，x² 是 x 的高阶。"
  },
  {
    "no": 85,
    "chapter": 2,
    "kp": "k7",
    "type": "choice",
    "difficulty": 2,
    "stem": "若 lim(Δx→0) [f(x₀+Δx)-f(x₀)]/Δx = k，则 lim(Δx→0) [f(x₀+2Δx)-f(x₀)]/Δx =（ ）",
    "answer": "A",
    "analysis": "将分子分母同乘2：原式 = 2·lim(Δx→0)[f(x₀+2Δx)-f(x₀)]/(2Δx) = 2f'(x₀) = 2k。故选A。",
    "options": [
      "2k",
      "k",
      "1/2 k",
      "以上都不是"
    ],
    "id": "q87"
  },
  {
    "no": 86,
    "chapter": 2,
    "kp": "k7",
    "type": "choice",
    "difficulty": 1,
    "stem": "设 f(x) 在 x₀ 处可导，则 lim(Δx→0) [f(x₀-Δx)-f(x₀)]/Δx =（ ）",
    "answer": "A",
    "analysis": "令 h=-Δx，则原式 = lim(h→0)[f(x₀+h)-f(x₀)]/(-h) = -f'(x₀)。故选A。",
    "options": [
      "-f'(x₀)",
      "f'(-x₀)",
      "f'(x₀)",
      "2f'(x₀)"
    ],
    "id": "q88"
  },
  {
    "no": 87,
    "chapter": 2,
    "kp": "k7",
    "type": "choice",
    "difficulty": 2,
    "stem": "设周期函数 f(x) 在 (-∞,+∞) 内可导，周期为4，且 lim(x→0) [f(1)-f(1-x)]/(2x) = -1，则曲线 y=f(x) 在点 (5,f(5)) 处的切线斜率为（ ）",
    "answer": "D",
    "analysis": "令 h=-x，原式 = lim(h→0)[f(1+h)-f(1)]/(2h) = (1/2)f'(1) = -1，故 f'(1)=-2。由周期为4得 f'(5)=f'(1)=-2。故选D。",
    "options": [
      "1/2",
      "0",
      "-10",
      "-2"
    ],
    "id": "q89"
  },
  {
    "no": 88,
    "chapter": 2,
    "kp": "k8",
    "type": "choice",
    "difficulty": 1,
    "stem": "函数 f(x)=1/3 x³+1/2 x²+6x+1 在点 (0,1) 处的切线与 x 轴交点的坐标是（ ）",
    "answer": "A",
    "analysis": "f'(x)=x²+x+6，f'(0)=6。切线方程为 y-1=6x，即 y=6x+1。令 y=0 得 x=-1/6。故选A。",
    "options": [
      "(-1/6,0)",
      "(-1,0)",
      "(1/6,0)",
      "(1,0)"
    ],
    "id": "q90"
  },
  {
    "no": 89,
    "chapter": 2,
    "kp": "k7",
    "type": "choice",
    "difficulty": 2,
    "stem": "已知 φ(x)={x²-1, x>2; ax+b, x≤2} 且 φ'(2) 存在，则常数 a、b 的值为（ ）",
    "answer": "C",
    "analysis": "可导必连续：2a+b=2²-1=3；右导数=2x|_{x=2}=4，左导数=a，故 a=4，代入得 b=-5。故选C。",
    "options": [
      "a=2,b=1",
      "a=-1,b=5",
      "a=4,b=-5",
      "a=3,b=-3"
    ],
    "id": "q91"
  },
  {
    "no": 90,
    "chapter": 2,
    "kp": "k7",
    "type": "choice",
    "difficulty": 1,
    "stem": "设函数 f(x) 在 x=1 处可导，且 lim(h→0) [f(1-2h)-f(1)]/(2h) = 1/2，则 f'(1) =（ ）",
    "answer": "B",
    "analysis": "令 t=-2h，原式 = lim(t→0)[f(1+t)-f(1)]/(-t) = -f'(1) = 1/2，故 f'(1)=-1/2。故选B。",
    "options": [
      "1",
      "-1/2",
      "1/2",
      "-1/4"
    ],
    "id": "q92"
  },
  {
    "no": 91,
    "chapter": 2,
    "kp": "k7",
    "type": "choice",
    "difficulty": 2,
    "stem": "设 f(x)=x(x²-1²)(x²-2²)…(x²-n²)，则 f'(0) =（ ）",
    "answer": "B",
    "analysis": "f'(0)=lim(x→0)[f(x)-f(0)]/x=lim(x→0)(x²-1)(x²-4)…(x²-n²)=(-1)^n·1·4·9…n²=(-1)^n(n!)²。故选B。",
    "options": [
      "(n!)²",
      "(-1)^n (n!)²",
      "n!",
      "(-1)^n n!"
    ],
    "id": "q93"
  },
  {
    "no": 92,
    "chapter": 2,
    "kp": "k7",
    "type": "choice",
    "difficulty": 3,
    "stem": "设 f(x)={(1-cos x)/√x, x>0; x²g(x), x≤0}，其中 g(x) 是有界函数，则 f(x) 在 x=0 处（ ）",
    "answer": "D",
    "analysis": "右极限 lim(x→0+)(1-cosx)/√x=lim x²/(2√x)=0；左极限 lim(x→0-)x²g(x)=0=f(0)，连续。右导数 lim (1-cosx)/(x√x)=lim x^(1/2)/2=0；左导数 lim x·g(x)=0，左右导数相等，故可导且 f'(0)=0。故选D。",
    "options": [
      "极限不存在",
      "极限存在，但不连续",
      "连续，但不可导",
      "可导"
    ],
    "id": "q94"
  },
  {
    "no": 93,
    "chapter": 2,
    "kp": "k7",
    "type": "choice",
    "difficulty": 2,
    "stem": "设函数 y=f(x) 在 x=x₀ 处可导，则 lim(h→0) [f(x₀+3h)-f(x₀-2h)]/h =（ ）",
    "answer": "D",
    "analysis": "原式 = lim{[f(x₀+3h)-f(x₀)]/h + [f(x₀)-f(x₀-2h)]/h} = 3f'(x₀)+2f'(x₀)=5f'(x₀)。故选D。",
    "options": [
      "f'(x₀)",
      "3f'(x₀)",
      "4f'(x₀)",
      "5f'(x₀)"
    ],
    "id": "q95"
  },
  {
    "no": 94,
    "chapter": 2,
    "kp": "k8",
    "type": "fill",
    "difficulty": 1,
    "stem": "若 f(x)=ln(1+x²)，则 lim(h→0) [f(3)-f(3-h)]/h = ______",
    "answer": "3/5",
    "analysis": "令 t=-h，原式 = lim(t→0)[f(3+t)-f(3)]/t = f'(3)。因 f'(x)=2x/(1+x²)，故 f'(3)=6/10=3/5。",
    "id": "q96"
  },
  {
    "no": 95,
    "chapter": 2,
    "kp": "k7",
    "type": "fill",
    "difficulty": 1,
    "stem": "设函数 f(x) 在 x=1 可导，且 df(x)/dx|_{x=1} = 1，则 lim(x→0) [f(1+2x)-f(1)]/x = ______",
    "answer": "2",
    "analysis": "原式 = 2·lim(x→0)[f(1+2x)-f(1)]/(2x) = 2f'(1) = 2×1 = 2。",
    "id": "q97"
  },
  {
    "no": 96,
    "chapter": 2,
    "kp": "k7",
    "type": "choice",
    "difficulty": 3,
    "stem": "设函数 f(x) 在点 x₀ 的某邻域内有定义，则在点 x₀ 处可导的一个充分条件是（ ）",
    "answer": "D",
    "analysis": "D中令 t=1/h→0，原式 = lim(t→0)[f(x₀+t)-f(x₀)]/t = f'(x₀)，故是充分条件。C不充分（如 f(x)=|x| 在 x₀=0 处对称差商为0但不可导）。按标准答案取D。",
    "options": [
      "lim(h→0)[f(x₀+2h)-f(x₀)]/h 存在",
      "lim(h→0)[f(x₀)-f(x₀-h)]/h 存在",
      "lim(h→0)[f(x₀+h)-f(x₀-h)]/h 存在",
      "lim(h→∞) h[f(x₀+1/h)-f(x₀)] 存在"
    ],
    "id": "q98"
  },
  {
    "no": 97,
    "chapter": 2,
    "kp": "k7",
    "type": "choice",
    "difficulty": 2,
    "stem": "设 f(x) 为奇函数，且 f'(x₀)=2，则 f'(-x₀) =（ ）",
    "answer": "C",
    "analysis": "由 f(-x)=-f(x) 两边求导得 -f'(-x)=-f'(x)，即 f'(-x)=f'(x)，奇函数的导函数为偶函数。故 f'(-x₀)=f'(x₀)=2。故选C。",
    "options": [
      "-2",
      "1/2",
      "2",
      "-1/2"
    ],
    "id": "q99"
  },
  {
    "no": 98,
    "chapter": 2,
    "kp": "k7",
    "type": "choice",
    "difficulty": 3,
    "stem": "设函数 f(x) 在 x=0 连续，下列命题错误的是（ ）",
    "answer": "D",
    "analysis": "A、B、C 均可由分母趋于0时分子必须趋于0推得（B还需结合 f(0)=0）。D中该极限只反映 f(2x)-f(-x) 的组合，不足以推出 f'(0) 存在，故D错误。",
    "options": [
      "若 lim(x→0) f(x)/x 存在，则 f(0)=0",
      "若 lim(x→0) f(x)/x 存在，则 f'(0) 存在",
      "若 lim(x→0) [f(2x)+f(x)]/x 存在，则 f(0)=0",
      "若 lim(x→0) [f(2x)-f(-x)]/x 存在，则 f'(0) 存在"
    ],
    "id": "q100"
  },
  {
    "no": 99,
    "chapter": 2,
    "kp": "k8",
    "type": "choice",
    "difficulty": 2,
    "stem": "设 y=e^{f(x)} 且 f(x) 二阶可导，则 y'' =（ ）",
    "answer": "D",
    "analysis": "y'=e^{f(x)}f'(x)，y''=e^{f(x)}[f'(x)]²+e^{f(x)}f''(x)=e^{f(x)}{[f'(x)]²+f''(x)}。故选D。",
    "options": [
      "e^{f(x)}",
      "e^{f(x)} f''(x)",
      "e^{f(x)}[f'(x) f''(x)]",
      "e^{f(x)}{[f'(x)]² + f''(x)}"
    ],
    "id": "q101"
  },
  {
    "no": 100,
    "chapter": 2,
    "kp": "k7",
    "type": "choice",
    "difficulty": 1,
    "stem": "设函数 f(x)=|x|，函数在 x=0 处（ ）",
    "answer": "D",
    "analysis": "|x| 在 x=0 处连续，但左导数为-1、右导数为1，不可导。故选D。",
    "options": [
      "可导但不连续",
      "不连续且不可导",
      "连续且可导",
      "连续但不可导"
    ],
    "id": "q102"
  },
  {
    "no": 101,
    "chapter": 2,
    "kp": "k7",
    "type": "choice",
    "difficulty": 1,
    "stem": "函数 y=|x-1| 在 x=1 处（ ）",
    "answer": "B",
    "analysis": "y=|x-1| 在 x=1 处连续，左导数-1、右导数1，不可导。故选B。",
    "options": [
      "连续且可导",
      "连续但不可导",
      "不连续且不可导",
      "不连续但可导"
    ],
    "id": "q103"
  },
  {
    "no": 102,
    "chapter": 2,
    "kp": "k7",
    "type": "choice",
    "difficulty": 2,
    "stem": "函数 f(x)=|x³-x| 不可导点的个数是（ ）",
    "answer": "A",
    "analysis": "x³-x=x(x-1)(x+1)，零点为-1、0、1，且均为单零点（函数变号），取绝对值后在这三点均不可导，共3个。故选A。",
    "options": [
      "3",
      "1",
      "0",
      "2"
    ],
    "id": "q104"
  },
  {
    "no": 103,
    "chapter": 2,
    "kp": "k7",
    "type": "choice",
    "difficulty": 1,
    "stem": "设函数 y=f(x) 在 x₀ 处可导，当自变量由 x₀ 增至 x₀+Δx 时，记 Δy 为 f(x) 的增量，dy 为 f(x) 的微分，则当 Δx→0 时，(Δy-dy)/Δx →（ ）",
    "answer": "B",
    "analysis": "由可导性 Δy=f'(x₀)Δx+o(Δx)，而 dy=f'(x₀)Δx，故 Δy-dy=o(Δx)，比值趋于0。故选B。",
    "options": [
      "-1",
      "0",
      "1",
      "∞"
    ],
    "id": "q105"
  },
  {
    "no": 104,
    "chapter": 2,
    "kp": "k7",
    "type": "choice",
    "difficulty": 2,
    "stem": "若 y=f(x) 有 f'(x₀)=1/2，则当 Δx→0 时，该函数在 x=x₀ 处的微分 dy 是（ ）",
    "answer": "B",
    "analysis": "dy=f'(x₀)Δx=(1/2)Δx，与 Δx 之比为1/2（非1），故为同阶但不等价的无穷小。故选B。",
    "options": [
      "与 Δx 等价的无穷小量",
      "与 Δx 同阶的无穷小量",
      "比 Δx 低阶的无穷小量",
      "比 Δx 高阶的无穷小量"
    ],
    "id": "q106"
  },
  {
    "no": 105,
    "chapter": 2,
    "kp": "k8",
    "type": "choice",
    "difficulty": 1,
    "stem": "设 y=f(t)，t=φ(x) 都可微，则 dy =（ ）",
    "answer": "A",
    "analysis": "由微分形式不变性，dy=f'(t)dt=f'(t)φ'(x)dx。故选A。",
    "options": [
      "f'(t)dt",
      "φ'(x)dx",
      "f'(t)φ'(x)dt",
      "f'(t)dx"
    ],
    "id": "q107"
  },
  {
    "no": 106,
    "chapter": 2,
    "kp": "k10",
    "type": "choice",
    "difficulty": 2,
    "stem": "当 x∈[0,1] 时，f''(x)>0，则 f'(0)、f'(1)、f(1)-f(0) 的大小次序为（ ）",
    "answer": "D",
    "analysis": "f''(x)>0 说明 f' 单调递增，故 f'(0)<f'(1)。由拉格朗日中值定理，f(1)-f(0)=f'(ξ)（ξ∈(0,1)），故 f'(0)<f'(ξ)<f'(1)。故选D。",
    "options": [
      "f'(0)>f(1)-f(0)>f'(1)",
      "f'(0)<f'(1)<f(1)-f(0)",
      "f'(0)>f'(1)>f(1)-f(0)",
      "f'(0)<f(1)-f(0)<f'(1)"
    ],
    "id": "q108"
  },
  {
    "no": 107,
    "chapter": 2,
    "kp": "k10",
    "type": "choice",
    "difficulty": 1,
    "stem": "下列结论正确的是（ ）",
    "answer": "C",
    "analysis": "可导必连续，C正确。驻点未必是极值点（如 x³ 在0处），极值点未必是驻点（如 |x| 在0处），连续未必可导。故选C。",
    "options": [
      "x₀ 是 f(x) 的驻点，则 x₀ 一定是 f(x) 的极值点",
      "x₀ 是 f(x) 的极值点，则 x₀ 一定是 f(x) 的驻点",
      "f(x) 在 x₀ 处可导，则一定在 x₀ 处连续",
      "f(x) 在 x₀ 处连续，则一定在 x₀ 处可导"
    ],
    "id": "q109"
  },
  {
    "no": 108,
    "chapter": 2,
    "kp": "k10",
    "type": "choice",
    "difficulty": 1,
    "stem": "f'(x₀)=0，若 f''(x₀)>0，则函数 f(x) 在 x₀ 处取得（ ）",
    "answer": "B",
    "analysis": "由极值的二阶充分条件：f'(x₀)=0 且 f''(x₀)>0 时，f(x) 在 x₀ 处取得极小值。故选B。",
    "options": [
      "极大值",
      "极小值",
      "极值点",
      "驻点"
    ],
    "id": "q110"
  },
  {
    "no": 109,
    "chapter": 2,
    "kp": "k10",
    "type": "choice",
    "difficulty": 1,
    "stem": "当 a<x<b 时，f''(x)>0，则曲线 f(x) 在 (a,b) 内（ ）",
    "answer": "C",
    "analysis": "f''(x)>0 表明曲线弧是凹的（凹向上）。故选C。",
    "options": [
      "单调增加",
      "单调减少",
      "凹",
      "凸"
    ],
    "id": "q111"
  },
  {
    "no": 110,
    "chapter": 2,
    "kp": "k8",
    "type": "choice",
    "difficulty": 2,
    "stem": "函数 y=(1-x)^x (x<1) 的微分 dy 为（ ）",
    "answer": "B",
    "analysis": "取对数 ln y=x ln(1-x)，求导得 y'/y=ln(1-x)-x/(1-x)，故 dy=(1-x)^x[ln(1-x)-x/(1-x)]dx。故选B。",
    "options": [
      "(1-x)²[ln(1-x)+x/(1-x)]dx",
      "(1-x)^x[ln(1-x)-x/(1-x)]dx",
      "x(1-x)^(x-1)dx",
      "-x(1-x)^(x-1)dx"
    ],
    "id": "q112"
  },
  {
    "no": 111,
    "chapter": 2,
    "kp": "k10",
    "type": "choice",
    "difficulty": 2,
    "stem": "曲线 f(x)=ln(x²+1) 的拐点是（ ）",
    "answer": "B",
    "analysis": "f'(x)=2x/(x²+1)，f''(x)=2(1-x²)/(x²+1)²。令 f''=0 得 x=±1，且两侧变号，f(±1)=ln2。故拐点为 (1,ln2) 和 (-1,ln2)。故选B。",
    "options": [
      "(1,ln1),(-1,ln1)",
      "(1,ln2),(-1,ln2)",
      "(ln2,1),(ln2,-1)",
      "(1,-ln2),(-1,-ln2)"
    ],
    "id": "q113"
  },
  {
    "no": 112,
    "chapter": 2,
    "kp": "k8",
    "type": "choice",
    "difficulty": 2,
    "stem": "若 f(u) 可导，且 y=f(3^x)，则 dy =（ ）",
    "answer": "B",
    "analysis": "由微分形式不变性，dy=f'(u)du=f'(3^x)d(3^x)（其中 d(3^x)=3^x ln3 dx）。故选B。",
    "options": [
      "f'(3^x)dx",
      "f'(3^x)d3^x",
      "[f(3^x)]'3^x dx",
      "f'(3^x)3^x dx"
    ],
    "id": "q114"
  },
  {
    "no": 113,
    "chapter": 2,
    "kp": "k10",
    "type": "choice",
    "difficulty": 2,
    "stem": "设 f'(x) 在 x=a 处连续，且 lim(x→a) f'(x)/(x-a) = -1，则（ ）",
    "answer": "B",
    "analysis": "由极限存在且分母趋于0，结合 f' 连续得 f'(a)=0；又 f''(a)=lim(x→a)[f'(x)-f'(a)]/(x-a)=-1<0，故 x=a 为极大值点。故选B。",
    "options": [
      "x=a 是 f(x) 的极小值点",
      "x=a 是 f(x) 的极大值点",
      "(a,f(a)) 是曲线 f(x) 的拐点",
      "x=a 不是 f(x) 的极值点，(a,f(a)) 也不是 f(x) 的拐点"
    ],
    "id": "q115"
  },
  {
    "no": 114,
    "chapter": 2,
    "kp": "k7",
    "type": "choice",
    "difficulty": 3,
    "stem": "要使函数 f(x)={x^n sin(1/x), x≠0; 0, x=0} 的导函数在 x=0 处连续，则 n 的取值（ ）",
    "answer": "D",
    "analysis": "f'(0)=lim(x→0)x^{n-1}sin(1/x) 需 n≥2 才存在且为0；x≠0 时 f'(x)=n x^{n-1}sin(1/x)-x^{n-2}cos(1/x)，要 lim(x→0)f'(x)=0 需 n-2≥1，即 n≥3。故选D。",
    "options": [
      "n=0",
      "n=1",
      "n=2",
      "n≥3"
    ],
    "id": "q116"
  },
  {
    "no": 115,
    "chapter": 2,
    "kp": "k8",
    "type": "choice",
    "difficulty": 2,
    "stem": "已知函数 f(x) 具有任何阶导数，且 f'(x)=[f(x)]²，则当 n 为大于2的正整数时，f(x) 的 n 阶导数 f^(n)(x) 为（ ）",
    "answer": "A",
    "analysis": "f'=f²，f''=2ff'=2f³，f'''=6f²f'=3!f⁴，归纳可得 f^(n)(x)=n![f(x)]^{n+1}。故选A。",
    "options": [
      "n![f(x)]^{n+1}",
      "n[f(x)]^{n+1}",
      "[f(x)]^{2n}",
      "n![f(x)]^{2n}"
    ],
    "id": "q117"
  },
  {
    "no": 116,
    "chapter": 2,
    "kp": "k8",
    "type": "choice",
    "difficulty": 2,
    "stem": "由方程 xy=e^{x+y} 确定的隐函数 y=y(x)，则 dy/dx =（ ）",
    "answer": "B",
    "analysis": "两边对 x 求导：y+xy'=e^{x+y}(1+y')=xy(1+y')，整理得 y'(x-xy)=y(x-1)，即 y'=y(x-1)/[x(1-y)]。故选B。",
    "options": [
      "x(y-1)/[y(1-x)]",
      "y(x-1)/[x(1-y)]",
      "y(x+1)/[x(y-1)]",
      "x(y+1)/[y(x-1)]"
    ],
    "id": "q118"
  },
  {
    "no": 117,
    "chapter": 2,
    "kp": "k7",
    "type": "choice",
    "difficulty": 2,
    "stem": "设 f(x)={x²sin(1/x), x>0; ax+b, x≤0} 在 x=0 处可导，则（ ）",
    "answer": "C",
    "analysis": "连续性要求 b=lim(x→0+)x²sin(1/x)=0；右导数 lim(x→0+)x sin(1/x)=0，左导数=a，可导要求 a=0。故选C。",
    "options": [
      "a=1,b=0",
      "a=0,b 为任意常数",
      "a=0,b=0",
      "a=1,b 为任意常数"
    ],
    "id": "q119"
  },
  {
    "no": 118,
    "chapter": 2,
    "kp": "k8",
    "type": "fill",
    "difficulty": 2,
    "stem": "设 f(x)=ln(1+x)，f^(5)(x) = ______",
    "answer": "4!/(1+x)^5",
    "analysis": "f'(x)=1/(1+x)，逐次求导得 f^(n)(x)=(-1)^{n-1}(n-1)!/(1+x)^n，故 f^(5)(x)=4!/(1+x)^5。",
    "id": "q120"
  },
  {
    "no": 119,
    "chapter": 2,
    "kp": "k8",
    "type": "choice",
    "difficulty": 2,
    "stem": "设 y=f(x) 由方程 e^{2x+y}-cos(xy)=e-1 所确定，则曲线 y=f(x) 在点 (0,1) 处的切线斜率为（ ）",
    "answer": "B",
    "analysis": "两边对 x 求导：e^{2x+y}(2+y')+sin(xy)(y+xy')=0。代入 (0,1)：e(2+y')=0，故 y'=-2。故选B。",
    "options": [
      "2",
      "-2",
      "1/2",
      "-1/2"
    ],
    "id": "q121"
  },
  {
    "no": 120,
    "chapter": 2,
    "kp": "k10",
    "type": "choice",
    "difficulty": 2,
    "stem": "曲线 y=(1+e^{-x²})/(1-e^{-x²})（ ）",
    "answer": "D",
    "analysis": "x→±∞ 时 e^{-x²}→0，y→1，有水平渐近线 y=1；x→0 时 e^{-x²}→1，分母趋于0、分子趋于2，有铅直渐近线 x=0。故选D。",
    "options": [
      "没有渐近线",
      "仅有水平渐近线",
      "仅有铅直渐近线",
      "既有水平渐近线又有铅直渐近线"
    ],
    "id": "q122"
  },
  {
    "no": 121,
    "chapter": 2,
    "kp": "k10",
    "type": "choice",
    "difficulty": 2,
    "stem": "曲线 y=2x³/(1-x)²（ ）",
    "answer": "C",
    "analysis": "x→1 时分母趋于0、分子趋于2，有垂直渐近线 x=1；x→∞ 时 y~2x→∞，无水平渐近线。故选C。",
    "options": [
      "既有水平渐近线，又有垂直渐近线",
      "只有水平渐近线",
      "有垂直渐近线 x=1",
      "没有渐近线"
    ],
    "id": "q123"
  },
  {
    "no": 122,
    "chapter": 2,
    "kp": "k10",
    "type": "choice",
    "difficulty": 2,
    "stem": "当 x=π/4 时，函数 f(x)=a cos x-(1/4)cos4x 取得极值，则 a =（ ）",
    "answer": "B",
    "analysis": "f'(x)=-a sin x+sin4x，令 f'(π/4)=-a·(√2/2)+sinπ=-a√2/2=0，得 a=0。此时 f''(π/4)=4cosπ=-4<0，确为极大值。故选B。",
    "options": [
      "-2",
      "0",
      "√2",
      "2"
    ],
    "id": "q124"
  },
  {
    "no": 123,
    "chapter": 2,
    "kp": "k7",
    "type": "choice",
    "difficulty": 2,
    "stem": "设函数对任意 x 均满足 f(1+x)=a f(x)，且 f'(0)=b，其中 a、b 为非零常数，则（ ）",
    "answer": "D",
    "analysis": "两边对 x 求导得 f'(1+x)=a f'(x)，令 x=0 得 f'(1)=a f'(0)=ab。故选D。",
    "options": [
      "f(x) 在 x=1 处不可导",
      "f(x) 在 x=1 处可导，且 f'(1)=a",
      "f(x) 在 x=1 处可导，且 f'(1)=b",
      "f(x) 在 x=1 处可导，且 f'(1)=ab"
    ],
    "id": "q125"
  },
  {
    "no": 124,
    "chapter": 2,
    "kp": "k7",
    "type": "choice",
    "difficulty": 2,
    "stem": "设 f(x) 为可导偶函数，且 g(x)=f(cos x)，则 g'(π/2) =（ ）",
    "answer": "A",
    "analysis": "g'(x)=f'(cos x)(-sin x)，g'(π/2)=-f'(0)。偶函数的导函数是奇函数，故 f'(0)=0，从而 g'(π/2)=0。故选A。",
    "options": [
      "0",
      "1",
      "-1",
      "2"
    ],
    "id": "q126"
  },
  {
    "no": 125,
    "chapter": 2,
    "kp": "k7",
    "type": "choice",
    "difficulty": 3,
    "stem": "设 f(x)=3x³+x²|x|，则使 f^(n)(0) 存在的最高阶导数 n 为（ ）",
    "answer": "C",
    "analysis": "x≥0 时 f(x)=4x³，x<0 时 f(x)=2x³。f'(0)=f''(0)=0 均存在；但 f'''(0⁺)=24，f'''(0⁻)=12，三阶导数不存在。故最高阶 n=2。故选C。",
    "options": [
      "0",
      "1",
      "2",
      "3"
    ],
    "id": "q127"
  },
  {
    "no": 126,
    "chapter": 2,
    "kp": "k9",
    "type": "choice",
    "difficulty": 1,
    "stem": "下列函数在 [-1,1] 上满足罗尔定理条件的是（ ）",
    "answer": "C",
    "analysis": "y=1-x² 在 [-1,1] 连续、在 (-1,1) 可导，且 f(-1)=f(1)=0，满足罗尔定理条件。其余选项或不连续或端点值不等。故选C。",
    "options": [
      "y=e^x",
      "ln|x|",
      "y=1-x²",
      "y=1/(1-x²)"
    ],
    "id": "q128"
  },
  {
    "no": 127,
    "chapter": 2,
    "kp": "k8",
    "type": "choice",
    "difficulty": 2,
    "stem": "函数 f(x)=(x-1)^x 的导数为（ ）",
    "answer": "D",
    "analysis": "取对数 ln f=x ln(x-1)，求导得 f'/f=ln(x-1)+x/(x-1)，故 f'=(x-1)^x[ln(x-1)+x/(x-1)]。故选D。",
    "options": [
      "x(x-1)^{x-1}",
      "(x-1)^{x-1}",
      "x^x ln x",
      "(x-1)^x [x/(x-1)+ln(x-1)]"
    ],
    "id": "q129"
  },
  {
    "no": 128,
    "chapter": 2,
    "kp": "k9",
    "type": "choice",
    "difficulty": 2,
    "stem": "设函数 f(x) 有连续的二阶导数，且 f(0)=0、f'(0)=1、f''(0)=-2，则极限 lim(x→0) [f(x)-x]/x² 等于（ ）",
    "answer": "D",
    "analysis": "用洛必达法则：原式 = lim(x→0)[f'(x)-1]/(2x) = lim(x→0) f''(x)/2 = f''(0)/2 = -1。故选D。",
    "options": [
      "1",
      "0",
      "2",
      "-1"
    ],
    "id": "q130"
  },
  {
    "no": 129,
    "chapter": 2,
    "kp": "k8",
    "type": "fill",
    "difficulty": 2,
    "stem": "设 y=x ln(x+√(x²+1))，则 dy/dx = ______",
    "answer": "ln(x+√(x²+1)) + x/√(x²+1)",
    "analysis": "因 [ln(x+√(x²+1))]'=1/√(x²+1)，由乘积求导法则得 y'=ln(x+√(x²+1))+x/√(x²+1)。",
    "id": "q131"
  },
  {
    "no": 130,
    "chapter": 2,
    "kp": "k8",
    "type": "fill",
    "difficulty": 1,
    "stem": "设 y=5^{sin x}，则 dy/dx = ______",
    "answer": "5^{sin x}·ln5·cos x",
    "analysis": "由复合函数求导：y'=5^{sin x}·ln5·(sin x)'=5^{sin x}·ln5·cos x。",
    "id": "q132"
  },
  {
    "no": 131,
    "chapter": 2,
    "kp": "k8",
    "type": "fill",
    "difficulty": 1,
    "stem": "设 y=ln√((1-x)/(1+x))，则 y'(0) = ______",
    "answer": "-1",
    "analysis": "y=(1/2)[ln(1-x)-ln(1+x)]，y'=-(1/2)[1/(1-x)+1/(1+x)]，故 y'(0)=-(1/2)(1+1)=-1。",
    "id": "q133"
  },
  {
    "no": 132,
    "chapter": 2,
    "kp": "k8",
    "type": "fill",
    "difficulty": 1,
    "stem": "y=f(x) 是 x²-y²-1=0 所确定的隐函数，则 d²y/dx² = ______",
    "answer": "-1/y³",
    "analysis": "两边求导得 2x-2yy'=0，即 y'=x/y；再求导得 y''=(y-xy')/y²=(y²-x²)/y³=-1/y³。",
    "id": "q134"
  },
  {
    "no": 133,
    "chapter": 2,
    "kp": "k8",
    "type": "fill",
    "difficulty": 2,
    "stem": "设函数 y=y(x) 由方程 ln(x²+y)=x³y+sin x 确定，则 dy/dx|_{x=0} = ______",
    "answer": "1",
    "analysis": "x=0 时 ln y=0 得 y=1。两边求导：(2x+y')/(x²+y)=3x²y+x³y'+cos x，代入 (0,1) 得 y'/1=1，故 y'(0)=1。",
    "id": "q135"
  },
  {
    "no": 134,
    "chapter": 2,
    "kp": "k8",
    "type": "fill",
    "difficulty": 2,
    "stem": "若函数 y=y(x) 由方程 y=1+x e^{xy} 确定，则 y' = ______",
    "answer": "e^{xy}(1+xy)/(1-x²e^{xy})",
    "analysis": "两边求导：y'=e^{xy}+x e^{xy}(y+xy')，整理得 y'(1-x²e^{xy})=e^{xy}(1+xy)，故 y'=e^{xy}(1+xy)/(1-x²e^{xy})。",
    "id": "q136"
  },
  {
    "no": 135,
    "chapter": 2,
    "kp": "k8",
    "type": "fill",
    "difficulty": 2,
    "stem": "由方程 arctan(y/x)=ln√(x²+y²) 所确定的 y 是 x 的函数，则 y' = ______",
    "answer": "(x+y)/(x-y)",
    "analysis": "两边求导：(y'x-y)/(x²+y²)=(x+yy')/(x²+y²)，即 y'x-y=x+yy'，解得 y'=(x+y)/(x-y)。",
    "id": "q137"
  },
  {
    "no": 136,
    "chapter": 2,
    "kp": "k8",
    "type": "fill",
    "difficulty": 2,
    "stem": "已知函数 y=y(x) 由方程 e^{xy}+y sin x=cos2x 确定，则 y' = ______",
    "answer": "-(2sin2x + y cos x + y e^{xy})/(x e^{xy} + sin x)",
    "analysis": "两边求导：e^{xy}(y+xy')+y' sin x+y cos x=-2sin2x，整理得 y'(x e^{xy}+sin x)=-(2sin2x+y cos x+y e^{xy})，即得结果。",
    "id": "q138"
  },
  {
    "no": 137,
    "chapter": 2,
    "kp": "k10",
    "type": "fill",
    "difficulty": 2,
    "stem": "函数 f(x)=(x²+1)/(3x)+sin(1/x)，则 f(x) 的水平渐近线为 ______",
    "answer": "无水平渐近线",
    "analysis": "当 x→∞ 时 (x²+1)/(3x)~x/3→∞，而 sin(1/x)→0，故 f(x)→∞，不存在水平渐近线。",
    "id": "q139"
  },
  {
    "no": 138,
    "chapter": 2,
    "kp": "k8",
    "type": "fill",
    "difficulty": 2,
    "stem": "设 y=y(x) 是由参数方程 {x=t³+3t+1, y=1+sin t} 确定的函数，则 dy/dx|_{t=0} = ______",
    "answer": "1/3",
    "analysis": "dx/dt=3t²+3，在 t=0 时为3；dy/dt=cos t，在 t=0 时为1。故 dy/dx=(dy/dt)/(dx/dt)=1/3。",
    "id": "q140"
  },
  {
    "no": 139,
    "chapter": 2,
    "kp": "k8",
    "type": "fill",
    "difficulty": 2,
    "stem": "设参数方程 {x=r²cos2θ, y=r³sin2θ}：(1) 当 r 是常数、θ 是参数时，dy/dx = ______；(2) 当 θ 是常数、r 是参数时，dy/dx = ______",
    "answer": "(1) -r cot2θ；(2) (3r/2)tan2θ",
    "analysis": "(1) dx/dθ=-2r²sin2θ，dy/dθ=2r³cos2θ，故 dy/dx=-r cot2θ；(2) dx/dr=2r cos2θ，dy/dr=3r²sin2θ，故 dy/dx=(3r/2)tan2θ。",
    "id": "q141"
  },
  {
    "no": 140,
    "chapter": 2,
    "kp": "k8",
    "type": "fill",
    "difficulty": 2,
    "stem": "设 {x=sin t, y=cos t}，则 d²y/dx² = ______",
    "answer": "-1/cos³t",
    "analysis": "dy/dx=(dy/dt)/(dx/dt)=(-sin t)/(cos t)=-tan t，故 d²y/dx²=d(-tan t)/dt ÷ (dx/dt)=(-sec²t)/(cos t)=-1/cos³t。",
    "id": "q142"
  },
  {
    "no": 141,
    "chapter": 2,
    "kp": "k8",
    "type": "fill",
    "difficulty": 2,
    "stem": "曲线 {x=1+t², y=t³} 在 t=2 处的切线方程为 ______",
    "answer": "y=3x-7",
    "analysis": "t=2 时点为 (5,8)；dx/dt=2t=4，dy/dt=3t²=12，dy/dx=3。切线：y-8=3(x-5)，即 y=3x-7。",
    "id": "q143"
  },
  {
    "no": 142,
    "chapter": 2,
    "kp": "k8",
    "type": "fill",
    "difficulty": 2,
    "stem": "若 y=y(x) 为方程 sin y+x e^y+2x=0 所确定的隐函数，则 dy = ______",
    "answer": "dy = -(e^y+2)/(cos y + x e^y) dx",
    "analysis": "两边求导：cos y·y'+e^y+x e^y·y'+2=0，解得 y'=-(e^y+2)/(cos y+x e^y)，故 dy=y'dx。",
    "id": "q144"
  },
  {
    "no": 143,
    "chapter": 2,
    "kp": "k8",
    "type": "fill",
    "difficulty": 1,
    "stem": "设函数 y=y(x) 由方程 e^y+xy-e=0 所确定的隐函数，则 dy = ______",
    "answer": "dy = -y/(e^y+x) dx",
    "analysis": "两边求导：e^y·y'+y+x·y'=0，解得 y'=-y/(e^y+x)，故 dy=y'dx。",
    "id": "q145"
  },
  {
    "no": 144,
    "chapter": 2,
    "kp": "k10",
    "type": "fill",
    "difficulty": 1,
    "stem": "y=x/(1+x²) 的单调增加区间是 ______",
    "answer": "(-1,1)",
    "analysis": "y'=[(1+x²)-2x²]/(1+x²)²=(1-x²)/(1+x²)²，y'>0 当且仅当 -1<x<1。",
    "id": "q146"
  },
  {
    "no": 145,
    "chapter": 2,
    "kp": "k10",
    "type": "fill",
    "difficulty": 1,
    "stem": "函数 y=sin x-x 在区间 [0,π] 上的最大值是 ______",
    "answer": "0",
    "analysis": "y'=cos x-1≤0，函数在 [0,π] 上单调递减，最大值在 x=0 处取得，为 y(0)=0。",
    "id": "q147"
  },
  {
    "no": 146,
    "chapter": 2,
    "kp": "k10",
    "type": "fill",
    "difficulty": 1,
    "stem": "方程 x⁵+2x-5=0 的正根的个数为 ______",
    "answer": "1",
    "analysis": "设 f(x)=x⁵+2x-5，f'(x)=5x⁴+2>0 严格递增；f(0)=-5<0，f(2)=31>0，故有且仅有一个正根。",
    "id": "q148"
  },
  {
    "no": 147,
    "chapter": 2,
    "kp": "k10",
    "type": "fill",
    "difficulty": 2,
    "stem": "直线 l 与 x 轴平行，且与曲线 y=x-e^x 相切，则切点坐标是 ______",
    "answer": "(0,-1)",
    "analysis": "y'=1-e^x，令 y'=0 得 x=0，此时 y=0-1=-1，故切点为 (0,-1)。",
    "id": "q149"
  },
  {
    "no": 148,
    "chapter": 2,
    "kp": "k8",
    "type": "fill",
    "difficulty": 2,
    "stem": "y=f(x) 由方程 x²+y³-sin x+6y=0 确定，则 dy/dx|_{x=0} = ______",
    "answer": "1/6",
    "analysis": "x=0 时 y³+6y=0 得 y=0。两边求导：2x+3y²y'-cos x+6y'=0，代入 (0,0) 得 -1+6y'=0，故 y'=1/6。",
    "id": "q150"
  },
  {
    "no": 149,
    "chapter": 2,
    "kp": "k10",
    "type": "fill",
    "difficulty": 1,
    "stem": "曲线 y=x³/(x+2) 的垂直渐近线为 ______",
    "answer": "x=-2",
    "analysis": "x=-2 时分母为0而分子为-8≠0，故 x=-2 是垂直渐近线。",
    "id": "q151"
  },
  {
    "no": 150,
    "chapter": 2,
    "kp": "k10",
    "type": "fill",
    "difficulty": 2,
    "stem": "y=x-ln(1+x) 的极值为 ______",
    "answer": "极小值 0（在 x=0 处取得）",
    "analysis": "定义域 x>-1，y'=1-1/(1+x)=x/(1+x)。x=0 处导数左负右正，取极小值 y(0)=0。",
    "id": "q152"
  },
  {
    "no": 151,
    "chapter": 2,
    "kp": "k7",
    "type": "fill",
    "difficulty": 2,
    "stem": "若 y=f(x) 满足 f(x)=f(0)+x+α(x)，且 lim(x→0) α(x)/x=0，则 f'(0) = ______",
    "answer": "1",
    "analysis": "f'(0)=lim(x→0)[f(x)-f(0)]/x=lim(x→0)[x+α(x)]/x=1+0=1。",
    "id": "q153"
  },
  {
    "no": 152,
    "chapter": 2,
    "kp": "k7",
    "type": "fill",
    "difficulty": 2,
    "stem": "设 f(x)=(x²-a²)g(x)，其中 g(x) 在 x=a 处连续，则 f'(a) = ______",
    "answer": "2a g(a)",
    "analysis": "f'(a)=lim(x→a)[f(x)-f(a)]/(x-a)=lim(x→a)(x²-a²)g(x)/(x-a)=lim(x→a)(x+a)g(x)=2a g(a)。",
    "id": "q154"
  },
  {
    "no": 153,
    "chapter": 2,
    "kp": "k10",
    "type": "fill",
    "difficulty": 2,
    "stem": "当 y=ax^n 与 y=ln x 相切时，a 的值为 ______",
    "answer": "1/(ne)",
    "analysis": "设切点 (x₀,y₀)：ax₀^n=ln x₀ 且 na x₀^{n-1}=1/x₀，即 na x₀^n=1，故 ln x₀=1/n，x₀=e^{1/n}，代回得 a·e=1/n，即 a=1/(ne)。",
    "id": "q155"
  },
  {
    "no": 154,
    "chapter": 2,
    "kp": "k8",
    "type": "fill",
    "difficulty": 2,
    "stem": "已知 d/dx[f(1/x²)] = 1/x，则 f'(1/2) = ______",
    "answer": "-1",
    "analysis": "由链式法则 f'(1/x²)·(-2/x³)=1/x，得 f'(1/x²)=-x²/2。令 1/x²=1/2 得 x²=2，故 f'(1/2)=-2/2=-1。",
    "id": "q156"
  },
  {
    "no": 155,
    "chapter": 2,
    "kp": "k7",
    "type": "fill",
    "difficulty": 2,
    "stem": "设 y=f(x) 由方程 e^{2x+y}-cos(xy)=e-1 所确定，则曲线 y=f(x) 在点 (0,1) 处的法线方程为 ______",
    "answer": "y = x/2 + 1",
    "analysis": "由第119题知切线斜率 y'(0)=-2，故法线斜率为 1/2。法线方程：y-1=(1/2)(x-0)，即 y=x/2+1。",
    "id": "q157"
  },
  {
    "no": 156,
    "chapter": 2,
    "kp": "k8",
    "type": "fill",
    "difficulty": 2,
    "stem": "曲线 {x=ln sin t, y=cos t} 在 t=π/2 处的切线方程为 ______",
    "answer": "x=0",
    "analysis": "t=π/2 时点为 (0,0)；dx/dt=cot t|_{t=π/2}=0，dy/dt=-sin t|_{t=π/2}=-1，故 dy/dx=∞，切线垂直于 x 轴，方程为 x=0。",
    "id": "q158"
  },
  {
    "no": 157,
    "chapter": 2,
    "kp": "k8",
    "type": "fill",
    "difficulty": 3,
    "stem": "若 {x=e^t sin t, y=e^t cos t}，则 d²y/dx² = ______",
    "answer": "-2/[e^t(sin t+cos t)³]",
    "analysis": "dx/dt=e^t(sin t+cos t)，dy/dt=e^t(cos t-sin t)，dy/dx=(cos t-sin t)/(sin t+cos t)。再对 t 求导得 -2/(sin t+cos t)²，除以 dx/dt 得 d²y/dx²=-2/[e^t(sin t+cos t)³]。",
    "id": "q159"
  },
  {
    "no": 158,
    "chapter": 2,
    "kp": "k10",
    "type": "fill",
    "difficulty": 1,
    "stem": "函数 y=x+4/x 的单调减少区间为 ______",
    "answer": "(-2,0)∪(0,2)",
    "analysis": "y'=1-4/x²<0 当且仅当 x²<4 且 x≠0，故单调减少区间为 (-2,0)∪(0,2)。",
    "id": "q160"
  },
  {
    "no": 159,
    "chapter": 2,
    "kp": "k8",
    "type": "solve",
    "difficulty": 2,
    "stem": "设 y=f(e^x)e^{f(x)}，且 f'(x) 存在，求 dy/dx。",
    "answer": "dy/dx = e^{f(x)}[e^x f'(e^x) + f(e^x)f'(x)]",
    "analysis": "由乘积与复合求导法则：y'=f'(e^x)·e^x·e^{f(x)}+f(e^x)·e^{f(x)}·f'(x)=e^{f(x)}[e^x f'(e^x)+f(e^x)f'(x)]。",
    "id": "q161"
  },
  {
    "no": 160,
    "chapter": 2,
    "kp": "k8",
    "type": "solve",
    "difficulty": 2,
    "stem": "设 y=y(x) 是由参数方程 {x=ln cos t, y=sin t - t cos t} 确定的函数，求 dy/dx 及 d²y/dx²|_{t=π/3}。",
    "answer": "dy/dx = -t cos t；d²y/dx²|_{t=π/3} = (√3-π)/6",
    "analysis": "dx/dt=-tan t，dy/dt=cos t-(cos t-t sin t)=t sin t，故 dy/dx=(t sin t)/(-tan t)=-t cos t。d²y/dx²=d(-t cos t)/dt ÷ (dx/dt)=[-(cos t-t sin t)]/(-tan t)=(cos t-t sin t)/tan t。代入 t=π/3 得 (1/2-π√3/6)/√3=(√3-π)/6。",
    "id": "q162"
  },
  {
    "no": 161,
    "chapter": 2,
    "kp": "k8",
    "type": "solve",
    "difficulty": 2,
    "stem": "设函数 y=f(x) 由 x²+xy+y²=4 确定，求 dy。",
    "answer": "dy = -(2x+y)/(x+2y) dx",
    "analysis": "两边对 x 求导：2x+y+xy'+2yy'=0，整理得 y'(x+2y)=-(2x+y)，故 dy=-(2x+y)/(x+2y) dx。",
    "id": "q163"
  },
  {
    "no": 162,
    "chapter": 2,
    "kp": "k10",
    "type": "solve",
    "difficulty": 2,
    "stem": "求函数 f(x)=(2+x³)/x 的单调区间及极值。",
    "answer": "单调递减区间 (-∞,0) 和 (0,1)，单调递增区间 (1,+∞)；极小值 f(1)=3，无极大值",
    "analysis": "f(x)=2/x+x²（x≠0），f'(x)=-2/x²+2x=2(x³-1)/x²。x<0 及 0<x<1 时 f'<0，x>1 时 f'>0；故 x=1 处取极小值 f(1)=3。",
    "id": "q164"
  },
  {
    "no": 163,
    "chapter": 2,
    "kp": "k10",
    "type": "solve",
    "difficulty": 2,
    "stem": "求函数 f(x)=arctan x 的凹凸区间和拐点。",
    "answer": "凹区间 (-∞,0)，凸区间 (0,+∞)，拐点 (0,0)",
    "analysis": "f'(x)=1/(1+x²)，f''(x)=-2x/(1+x²)²。x<0 时 f''>0（凹），x>0 时 f''<0（凸）；x=0 处 f'' 变号，f(0)=0，故拐点为 (0,0)。",
    "id": "q165"
  },
  {
    "no": 164,
    "chapter": 2,
    "kp": "k10",
    "type": "solve",
    "difficulty": 3,
    "stem": "求函数 y=(x+1)³/(x-1)² 的极值和单调区间。",
    "answer": "单调递增区间 (-∞,1)、(5,+∞)，单调递减区间 (1,5)；极小值 y(5)=27/2，无极大值",
    "analysis": "y'=(x+1)²(x-5)/(x-1)³（x≠1）。列表分析符号：x<1 时 y'>0，1<x<5 时 y'<0，x>5 时 y'>0。x=5 取极小值 6³/4²=216/16=27/2；x=-1 处 y'=0 但不变号，非极值。",
    "id": "q166"
  },
  {
    "no": 165,
    "chapter": 2,
    "kp": "k10",
    "type": "solve",
    "difficulty": 3,
    "stem": "求函数 y=(x+1)/x² 的单调区间、极值、凹凸区间和拐点。",
    "answer": "递减区间 (-∞,-2)、(0,+∞)，递增区间 (-2,0)；极小值 y(-2)=-1/4；凸区间 (-∞,-3)，凹区间 (-3,0)∪(0,+∞)；拐点 (-3,-2/9)",
    "analysis": "y'=-(x+2)/x³，y''=2(x+3)/x⁴。由 y' 符号得单调性与极小值 y(-2)=-1/4；由 y'' 符号得凹凸区间，x=-3 处变号且 y(-3)=-2/9，为拐点。",
    "id": "q167"
  },
  {
    "no": 166,
    "chapter": 2,
    "kp": "k10",
    "type": "solve",
    "difficulty": 2,
    "stem": "求函数 y=x+2cos x 在 [0,π/2] 上的最值。",
    "answer": "最大值 π/6+√3（在 x=π/6 处），最小值 π/2（在 x=π/2 处）",
    "analysis": "y'=1-2sin x=0 在 [0,π/2] 内得 x=π/6。比较 y(0)=2、y(π/6)=π/6+√3、y(π/2)=π/2，得最大值 π/6+√3，最小值 π/2。",
    "id": "q168"
  },
  {
    "no": 167,
    "chapter": 2,
    "kp": "k10",
    "type": "solve",
    "difficulty": 2,
    "stem": "证明方程 x-cos x=0 有且仅有一个实根。",
    "answer": "有且仅有一个实根",
    "analysis": "设 f(x)=x-cos x，连续；f(0)=-1<0，f(1)=1-cos1>0，由零点存在定理至少有一根。又 f'(x)=1+sin x≥0 且只在孤立点为0，f 严格单调递增，故根唯一。",
    "id": "q169"
  },
  {
    "no": 168,
    "chapter": 2,
    "kp": "k10",
    "type": "solve",
    "difficulty": 3,
    "stem": "讨论方程 x²=x sin x+cos x 的根的个数。",
    "answer": "有且仅有两个实根（一正一负）",
    "analysis": "设 f(x)=x²-x sin x-cos x，为偶函数。f'(x)=2x-sin x-x cos x=x(2-cos x)，x>0 时 f'>0；f(0)=-1<0，f(2)=2+cos2>0，故在 (0,2) 有唯一正根；由偶性在 (-2,0) 有唯一负根，共两个实根。",
    "id": "q170"
  },
  {
    "no": 169,
    "chapter": 2,
    "kp": "k10",
    "type": "solve",
    "difficulty": 3,
    "stem": "设函数 f(x)=x²-∫₀^x f(t)dt，求 f(x) 在 [0,1] 上的最大值与最小值。",
    "answer": "最小值 0（在 x=0 处），最大值 2/e（在 x=1 处）",
    "analysis": "两边求导得 f'(x)=2x-f(x)，即 f'+f=2x；又 f(0)=0，解得 f(x)=2(x-1+e^{-x})。f'(x)=2(1-e^{-x})≥0，f 在 [0,1] 单调递增，故最小值 f(0)=0，最大值 f(1)=2/e。",
    "id": "q171"
  },
  {
    "no": 170,
    "chapter": 2,
    "kp": "k7",
    "type": "solve",
    "difficulty": 2,
    "stem": "已知 f(x)={sin x, x<0; x, x≥0}，求 f'(x)。",
    "answer": "f'(x)={cos x, x<0; 1, x≥0}",
    "analysis": "x<0 时 f'=cos x；x>0 时 f'=1。x=0 处左导数 lim(x→0-)sin x/x=1，右导数 lim(x→0+)x/x=1，相等，故 f'(0)=1。",
    "id": "q172"
  },
  {
    "no": 171,
    "chapter": 2,
    "kp": "k8",
    "type": "solve",
    "difficulty": 2,
    "stem": "求函数 y=(x²-x+1)^x 的导数 y'。",
    "answer": "y' = (x²-x+1)^x [ln(x²-x+1) + x(2x-1)/(x²-x+1)]",
    "analysis": "取对数 ln y=x ln(x²-x+1)，两边求导得 y'/y=ln(x²-x+1)+x(2x-1)/(x²-x+1)，乘以 y 即得。",
    "id": "q173"
  },
  {
    "no": 172,
    "chapter": 2,
    "kp": "k8",
    "type": "solve",
    "difficulty": 2,
    "stem": "求函数 y=x²√((1+x)/(1-x)) 的导数 y'。",
    "answer": "y' = x²√((1+x)/(1-x)) [2/x + 1/(1-x²)]",
    "analysis": "取对数 ln y=2ln x+(1/2)[ln(1+x)-ln(1-x)]，求导得 y'/y=2/x+(1/2)[1/(1+x)+1/(1-x)]=2/x+1/(1-x²)。",
    "id": "q174"
  },
  {
    "no": 173,
    "chapter": 2,
    "kp": "k9",
    "type": "solve",
    "difficulty": 2,
    "stem": "若函数 f(x) 有二阶导数，且 f(0)=0、f'(0)=1、f''(0)=2，求极限 lim(x→0) [f(x)-x]/x²。",
    "answer": "1",
    "analysis": "两次使用洛必达法则：原式 = lim(x→0)[f'(x)-1]/(2x) = lim(x→0) f''(x)/2 = f''(0)/2 = 1。",
    "id": "q175"
  },
  {
    "no": 174,
    "chapter": 2,
    "kp": "k8",
    "type": "solve",
    "difficulty": 2,
    "stem": "设 y=y(x) 由方程 1-y+x e^y=0 确定，求 dy/dx|_{x=0} 及 d²y/dx²|_{x=0}。",
    "answer": "dy/dx|_{x=0}=e；d²y/dx²|_{x=0}=2e²",
    "analysis": "x=0 时 y=1。两边求导：-y'+e^y+x e^y y'=0，代入 (0,1) 得 y'(0)=e。再求导：-y''+2e^y y'+x e^y(y')²+x e^y y''=0，代入得 y''(0)=2e²。",
    "id": "q176"
  },
  {
    "no": 175,
    "chapter": 2,
    "kp": "k8",
    "type": "solve",
    "difficulty": 2,
    "stem": "已知参数方程 {x=arctan t, y=1-ln(1+t²)}，求 dy/dx|_{t=1} 及 d²y/dx²。",
    "answer": "dy/dx|_{t=1} = -2；d²y/dx² = -2(1+t²)",
    "analysis": "dx/dt=1/(1+t²)，dy/dt=-2t/(1+t²)，故 dy/dx=-2t，t=1 时为-2。d²y/dx²=d(-2t)/dt ÷ (dx/dt)=-2÷[1/(1+t²)]=-2(1+t²)。",
    "id": "q177"
  },
  {
    "no": 176,
    "chapter": 2,
    "kp": "k8",
    "type": "solve",
    "difficulty": 2,
    "stem": "设参数方程 {x=2+t², y=∫₀^t cos u² du}，求 dy/dx 及 d²y/dx²。",
    "answer": "dy/dx = cos t²/(2t)；d²y/dx² = -(2t² sin t² + cos t²)/(4t³)",
    "analysis": "dx/dt=2t，dy/dt=cos t²，故 dy/dx=cos t²/(2t)。再求导：d/dt[cos t²/(2t)]=-(2t² sin t²+cos t²)/(2t²)，除以 dx/dt=2t 得二阶导。",
    "id": "q178"
  },
  {
    "no": 177,
    "chapter": 2,
    "kp": "k9",
    "type": "solve",
    "difficulty": 3,
    "stem": "f(x) 在 [0,3] 上连续，(0,3) 内可导，f(0)+f(1)+f(2)=3f(3)。证明：∃ξ∈(0,3)，使得 f'(ξ)=0。",
    "answer": "证明见解析",
    "analysis": "设 m、M 为 f 在 [0,2] 上的最小最大值，则 3m≤f(0)+f(1)+f(2)≤3M，故 f(3)∈[m,M]。由介值定理存在 c∈[0,2] 使 f(c)=f(3)。在 [c,3] 上用罗尔定理，存在 ξ∈(c,3)⊂(0,3) 使 f'(ξ)=0。",
    "id": "q179"
  },
  {
    "no": 178,
    "chapter": 2,
    "kp": "k9",
    "type": "solve",
    "difficulty": 3,
    "stem": "f(x) 在 [0,1] 可导，f(0)=f(1)=0。证明：∃ξ∈(0,1)，使得 2f(ξ)+ξf'(ξ)=0。",
    "answer": "证明见解析",
    "analysis": "令 F(x)=x²f(x)，则 F(0)=F(1)=0，F 连续可导。由罗尔定理存在 ξ∈(0,1) 使 F'(ξ)=2ξf(ξ)+ξ²f'(ξ)=ξ[2f(ξ)+ξf'(ξ)]=0。因 ξ≠0，故 2f(ξ)+ξf'(ξ)=0。",
    "id": "q180"
  },
  {
    "no": 179,
    "chapter": 2,
    "kp": "k9",
    "type": "solve",
    "difficulty": 2,
    "stem": "f(x) 在 [a,b] 上具有二阶导数，且 f(x₁)=f(x₂)=f(x₃)，其中 a<x₁<x₂<x₃<b。证明：∃ξ∈(x₁,x₃)，使得 f''(ξ)=0。",
    "answer": "证明见解析",
    "analysis": "在 [x₁,x₂]、[x₂,x₃] 上分别用罗尔定理，得 c₁∈(x₁,x₂)、c₂∈(x₂,x₃) 使 f'(c₁)=f'(c₂)=0。再在 [c₁,c₂] 上对 f' 用罗尔定理，存在 ξ∈(c₁,c₂)⊂(x₁,x₃) 使 f''(ξ)=0。",
    "id": "q181"
  },
  {
    "no": 180,
    "chapter": 2,
    "kp": "k9",
    "type": "solve",
    "difficulty": 3,
    "stem": "f(x)=4ax³+3bx²+2cx+d 且 a+b+c+d=0。证明：(1) f(x) 在 (0,1) 至少有一个根；(2) 当 3b²<8ac 时，f(x) 在 (0,1) 只有一个根。",
    "answer": "证明见解析",
    "analysis": "(1) 令 F(x)=ax⁴+bx³+cx²+dx，F(0)=0，F(1)=a+b+c+d=0，由罗尔定理存在 ξ∈(0,1) 使 F'(ξ)=f(ξ)=0。(2) f'(x)=12ax²+6bx+2c，判别式 Δ=36b²-96ac=12(3b²-8ac)<0，故 f' 恒不变号，f 严格单调，根唯一。",
    "id": "q182"
  },
  {
    "no": 181,
    "chapter": 2,
    "kp": "k9",
    "type": "solve",
    "difficulty": 3,
    "stem": "f(x) 在 [0,1] 连续，在 (0,1) 内可导，且 f(0)=0、f(1)=1。证明：(1) ∃ξ∈(0,1)，使得 f(ξ)=1-ξ；(2) 存在不同的两点 ξ、η，使得 f'(ξ)f'(η)=1。",
    "answer": "证明见解析",
    "analysis": "(1) 令 F(x)=f(x)+x-1，F(0)=-1<0，F(1)=1>0，由零点定理存在 ξ∈(0,1) 使 F(ξ)=0。(2) 在 [0,ξ]、[ξ,1] 上分别用拉格朗日中值定理：f'(η₁)=(1-ξ)/ξ，f'(η₂)=ξ/(1-ξ)，两式相乘得 f'(η₁)f'(η₂)=1，且 η₁≠η₂。",
    "id": "q183"
  },
  {
    "no": 182,
    "chapter": 2,
    "kp": "k9",
    "type": "solve",
    "difficulty": 2,
    "stem": "f(x) 在 [a,b] 上连续，(a,b) 内可导，(a>0)。证明：∃ξ∈(a,b)，使得 2ξ[f(b)-f(a)]=(b²-a²)f'(ξ)。",
    "answer": "证明见解析",
    "analysis": "对 f(x) 与 g(x)=x² 在 [a,b] 上用柯西中值定理：[f(b)-f(a)]/(b²-a²)=f'(ξ)/g'(ξ)=f'(ξ)/(2ξ)，整理即得结论。",
    "id": "q184"
  },
  {
    "no": 183,
    "chapter": 2,
    "kp": "k9",
    "type": "solve",
    "difficulty": 3,
    "stem": "f(x) 在 [a,b] 上连续，(a,b) 内可导，且 f'(x)≠0。证明：∃ξ,η∈(a,b)，使 f'(ξ)/f'(η)=[(e^b-e^a)/(b-a)]·e^{-η}。",
    "answer": "证明见解析",
    "analysis": "对 f 用拉格朗日中值定理：f(b)-f(a)=f'(ξ)(b-a)。对 f 与 e^x 用柯西中值定理：[f(b)-f(a)]/(e^b-e^a)=f'(η)/e^η。联立两式消去 f(b)-f(a)，整理即得所证等式。",
    "id": "q185"
  },
  {
    "no": 184,
    "chapter": 2,
    "kp": "k10",
    "type": "solve",
    "difficulty": 2,
    "stem": "证明：当 x>e 时，e^x>x^e。",
    "answer": "证明见解析",
    "analysis": "令 g(x)=x-e ln x（x>e），g'(x)=1-e/x=(x-e)/x>0，故 g 在 (e,+∞) 递增，g(e)=0，从而 x>e 时 g(x)>0，即 x>e ln x。两边取指数得 e^x>x^e。",
    "id": "q186"
  },
  {
    "no": 185,
    "chapter": 2,
    "kp": "k9",
    "type": "solve",
    "difficulty": 2,
    "stem": "当 0<a<b 时，证明：(b-a)/(1+b²) < arctan b - arctan a < (b-a)/(1+a²)。",
    "answer": "证明见解析",
    "analysis": "对 f(x)=arctan x 在 [a,b] 上用拉格朗日中值定理：arctan b-arctan a=(b-a)/(1+ξ²)，ξ∈(a,b)。由 0<a<ξ<b 得 1+a²<1+ξ²<1+b²，取倒数并乘正数 (b-a) 即得所证不等式。",
    "id": "q187"
  },
  {
    "no": 186,
    "chapter": 2,
    "kp": "k9",
    "type": "solve",
    "difficulty": 2,
    "stem": "证明：arctan x + arccot x = π/2 (-1≤x≤1)。",
    "answer": "证明见解析",
    "analysis": "令 f(x)=arctan x+arccot x，则 f'(x)=1/(1+x²)-1/(1+x²)=0，故 f 为常数。取 x=0 得 f(0)=0+π/2=π/2，故恒有 arctan x+arccot x=π/2。",
    "id": "q188"
  },
  {
    "no": 187,
    "chapter": 2,
    "kp": "k10",
    "type": "solve",
    "difficulty": 2,
    "stem": "讨论 ln x=4x 有几个实根。",
    "answer": "0 个实根",
    "analysis": "设 f(x)=ln x-4x（x>0），f'(x)=1/x-4=(1-4x)/x，在 x=1/4 处取最大值 f(1/4)=-ln4-1<0。故 f(x)<0 恒成立，方程无实根。",
    "id": "q189"
  },
  {
    "no": 188,
    "chapter": 2,
    "kp": "k10",
    "type": "solve",
    "difficulty": 2,
    "stem": "求方程 x²-2+cos x=0 根的个数。",
    "answer": "2 个实根",
    "analysis": "设 f(x)=x²-2+cos x，为偶函数。x>0 时 f'(x)=2x-sin x>0，f 严格递增；f(0)=-1<0，f(2)=2+cos2>0，故有唯一正根。由偶性有唯一负根，共两个实根。",
    "id": "q190"
  },
  {
    "no": 189,
    "chapter": 2,
    "kp": "k9",
    "type": "solve",
    "difficulty": 2,
    "stem": "f(x) 在 [0,2] 连续，在 (0,2) 可导，且 f(0)=∫₁² f(x)dx。证明：∃ξ∈(0,2)，使得 f'(ξ)=0。",
    "answer": "证明见解析",
    "analysis": "由积分中值定理，∫₁²f(x)dx=f(c)(2-1)=f(c)，其中 c∈(1,2)，故 f(0)=f(c)。在 [0,c] 上用罗尔定理，存在 ξ∈(0,c)⊂(0,2) 使 f'(ξ)=0。",
    "id": "q191"
  },
  {
    "no": 190,
    "chapter": 2,
    "kp": "k9",
    "type": "solve",
    "difficulty": 3,
    "stem": "设 f(x) 二阶可导，lim(x→0) [f(x)-1]/x=0，f(1)=1。证明：∃ξ∈(0,1)，使得 f''(ξ)=0。",
    "answer": "证明见解析",
    "analysis": "由极限存在得 f(0)=1 且 f'(0)=0；又 f(1)=1=f(0)，由罗尔定理存在 η∈(0,1) 使 f'(η)=0。再对 f' 在 [0,η] 上用罗尔定理，存在 ξ∈(0,η)⊂(0,1) 使 f''(ξ)=0。",
    "id": "q192"
  },
  {
    "no": 191,
    "chapter": 2,
    "kp": "k9",
    "type": "solve",
    "difficulty": 3,
    "stem": "设 f(x) 二阶可导，lim(x→0) f(x)/x=1，f(1)=1。证明：∃ξ∈(0,1)，使 f''(ξ)-f'(ξ)+1=0。",
    "answer": "证明见解析",
    "analysis": "由极限得 f(0)=0、f'(0)=1。令 h(x)=f(x)-x，h(0)=h(1)=0，由罗尔定理存在 η∈(0,1) 使 h'(η)=0，即 f'(η)=1。令 g(x)=e^{-x}[f'(x)-1]，则 g(0)=g(η)=0，g'(x)=e^{-x}[f''(x)-f'(x)+1]。由罗尔定理存在 ξ∈(0,η) 使 g'(ξ)=0，即 f''(ξ)-f'(ξ)+1=0。",
    "id": "q193"
  },
  {
    "no": 192,
    "chapter": 2,
    "kp": "k9",
    "type": "solve",
    "difficulty": 3,
    "stem": "设 f(x) 在 [0,1] 可微，且 f(1)=2∫₀^{1/2} e^{x-x²} f(x)dx。证明：∃ξ∈(0,1)，使 f'(ξ)=(2ξ-1)f(ξ)。",
    "answer": "证明见解析",
    "analysis": "令 g(x)=e^{x-x²}f(x)，则 g'(x)=e^{x-x²}[f'(x)-(2x-1)f(x)]，且 g(1)=f(1)。由积分中值定理，2∫₀^{1/2}g(x)dx=2·g(η)·(1/2)=g(η)，η∈(0,1/2)。故 g(1)=g(η)，由罗尔定理存在 ξ∈(η,1)⊂(0,1) 使 g'(ξ)=0，即 f'(ξ)=(2ξ-1)f(ξ)。",
    "id": "q194"
  },
  {
    "no": 193,
    "chapter": 2,
    "kp": "k9",
    "type": "solve",
    "difficulty": 3,
    "stem": "设 f(x) 在 [0,1] 可微，f(0)=0、f(1)=1/3。证明：∃ξ∈(0,1/2)、η∈(1/2,1)，使 f'(ξ)+f'(η)=ξ²+η²。",
    "answer": "证明见解析",
    "analysis": "令 g(x)=f(x)-x³/3，则 g(0)=g(1)=0。在 [0,1/2]、[1/2,1] 上分别用拉格朗日中值定理：g'(ξ)=[g(1/2)-g(0)]/(1/2)=2g(1/2)，g'(η)=[g(1)-g(1/2)]/(1/2)=-2g(1/2)。相加得 g'(ξ)+g'(η)=0，即 [f'(ξ)-ξ²]+[f'(η)-η²]=0，故 f'(ξ)+f'(η)=ξ²+η²。",
    "id": "q195"
  },
  {
    "no": 194,
    "chapter": 2,
    "kp": "k9",
    "type": "solve",
    "difficulty": 2,
    "stem": "设不恒为常数的函数 f(x) 在 [a,b] 上连续，在 (a,b) 内可导，且 f(a)=f(b)。证明：∃ξ∈(a,b)，使得 f'(ξ)>0。",
    "answer": "证明见解析",
    "analysis": "因 f 不恒为常数，存在 c∈(a,b) 使 f(c)≠f(a)。若 f(c)>f(a)，在 [a,c] 上用拉格朗日中值定理得 f'(ξ)=[f(c)-f(a)]/(c-a)>0；若 f(c)<f(a)=f(b)，在 [c,b] 上用拉格朗日中值定理得 f'(ξ)=[f(b)-f(c)]/(b-c)>0。",
    "id": "q196"
  },
  {
    "no": 195,
    "chapter": 2,
    "kp": "k10",
    "type": "solve",
    "difficulty": 2,
    "stem": "欲做一个底为正方形、容积为108m³的长方体开口容器，怎样做所用材料最省？",
    "answer": "底面边长6m、高3m时所用材料最省",
    "analysis": "设底边长为 x，高为 h=108/x²。开口容器表面积 S=x²+4xh=x²+432/x。S'(x)=2x-432/x²=0 得 x³=216，x=6，h=3；S''>0，确为最小值。",
    "id": "q197"
  },
  {
    "no": 196,
    "chapter": 2,
    "kp": "k10",
    "type": "solve",
    "difficulty": 2,
    "stem": "欲用围墙围成面积为216m²的一块矩形土地，并在正中间添一堵墙将其隔成两块，问这块土地的长和宽选取多大的尺寸，才能使所用建筑材料最省？",
    "answer": "长18m、宽12m（中间隔墙长12m）时材料最省",
    "analysis": "设与隔墙垂直的边长为 x、隔墙长为 y，则 xy=216，围墙总长 L=2x+3y=2x+648/x。L'(x)=2-648/x²=0 得 x=18，y=12；L''>0，为最小值。即长18m、宽12m。",
    "id": "q198"
  },
  {
    "no": 197,
    "chapter": 2,
    "kp": "k10",
    "type": "solve",
    "difficulty": 3,
    "stem": "讨论方程 ln x=ax (a>0) 有几个实根。",
    "answer": "0<a<1/e 时有两个实根；a=1/e 时有一个实根；a>1/e 时无实根",
    "analysis": "设 f(x)=ln x-ax（x>0），f'(x)=(1-ax)/x，在 x=1/a 处取最大值 f(1/a)=ln(1/a)-1=-ln a-1。当 0<a<1/e 时最大值>0，结合两端趋于-∞，有两个实根；当 a=1/e 时最大值=0，恰有一个实根；当 a>1/e 时最大值<0，无实根。",
    "id": "q199"
  },
  {
    "no": 198,
    "chapter": 2,
    "kp": "k9",
    "type": "solve",
    "difficulty": 3,
    "stem": "设 f(x) 在 [a,b] 上连续，且 f(x)>0，F(x)=∫ₐ^x f(t)dt + ∫ᵇ_x 1/f(t)dt。证明：F(x)=0 在 (a,b) 有且仅有一个实根。",
    "answer": "证明见解析",
    "analysis": "F(a)=-∫ₐᵇ1/f(t)dt<0，F(b)=∫ₐᵇf(t)dt>0，由连续性及零点存在定理，F 在 (a,b) 至少有一个零点。又 F'(x)=f(x)+1/f(x)>0，F 严格单调递增，故零点唯一。",
    "id": "q200"
  },
  {
    "no": 199,
    "chapter": 2,
    "kp": "k10",
    "type": "solve",
    "difficulty": 2,
    "stem": "求曲线 y=(3x²+2)/(1-x²) 的渐近线。",
    "answer": "垂直渐近线 x=1 和 x=-1；水平渐近线 y=-3",
    "analysis": "令 1-x²=0 得 x=±1，此时分子=5≠0，故 x=1、x=-1 为垂直渐近线。当 x→∞ 时 y=(3x²+2)/(1-x²)→-3，故 y=-3 为水平渐近线。",
    "id": "q201"
  },
  {
    "no": 200,
    "chapter": 3,
    "kp": "k11",
    "type": "choice",
    "difficulty": 1,
    "stem": "若∫f(x)dx=F(x)+c，则∫f(2x)dx等于（ ）",
    "answer": "D",
    "analysis": "令u=2x，则du=2dx，dx=du/2。∫f(2x)dx=(1/2)∫f(u)du=(1/2)F(u)+c=(1/2)F(2x)+c。故选D。",
    "options": [
      "2F(2x)+c",
      "-F(2x)+c",
      "F(x)+c",
      "(1/2)F(2x)+c"
    ],
    "id": "q202"
  },
  {
    "no": 201,
    "chapter": 3,
    "kp": "k11",
    "type": "choice",
    "difficulty": 2,
    "stem": "若lnx/x为函数f(x)的一个原函数，则∫xf'(x)dx=（ ）",
    "answer": "D",
    "analysis": "由题意f(x)=(lnx/x)'=(1-lnx)/x²。分部积分：∫xf'(x)dx=xf(x)-∫f(x)dx=x·(1-lnx)/x²-lnx/x+c=(1-lnx)/x-lnx/x+c=(1-2lnx)/x+c。故选D。",
    "options": [
      "lnx/x+c",
      "(1-lnx-xlnx)/x²+c",
      "1/x+c",
      "(1-2lnx)/x+c"
    ],
    "id": "q203"
  },
  {
    "no": 202,
    "chapter": 3,
    "kp": "k11",
    "type": "choice",
    "difficulty": 2,
    "stem": "已知g(x)的一个原函数是xln(1+x²)，则∫g'(x)dx=（ ）",
    "answer": "B",
    "analysis": "∫g'(x)dx=g(x)+c。由原函数定义g(x)=[xln(1+x²)]'=ln(1+x²)+x·2x/(1+x²)=ln(1+x²)+2x²/(1+x²)。故选B。",
    "options": [
      "xln(1+x²)+c",
      "ln(1+x²)+2x²/(1+x²)+c",
      "ln(1+x²)+2x²/(1+x²)",
      "(1/2)(1+x²)ln(1+x²)+c"
    ],
    "id": "q204"
  },
  {
    "no": 203,
    "chapter": 3,
    "kp": "k11",
    "type": "choice",
    "difficulty": 1,
    "stem": "已知函数f(x)在(-∞,+∞)可导，且恒有f'(x)=0，又有f(-1)=1，则f(x)=（ ）",
    "answer": "A",
    "analysis": "由拉格朗日中值定理，f'(x)≡0说明f(x)为常数，又f(-1)=1，故f(x)≡1。故选A。",
    "options": [
      "1",
      "-1",
      "0",
      "x"
    ],
    "id": "q205"
  },
  {
    "no": 204,
    "chapter": 3,
    "kp": "k11",
    "type": "choice",
    "difficulty": 1,
    "stem": "若函数f(x)的一个原函数为lnx，则f'(x)=（ ）",
    "answer": "B",
    "analysis": "f(x)=(lnx)'=1/x，故f'(x)=(1/x)'=-1/x²。故选B。",
    "options": [
      "1/x",
      "-1/x²",
      "lnx",
      "xlnx"
    ],
    "id": "q206"
  },
  {
    "no": 205,
    "chapter": 3,
    "kp": "k11",
    "type": "choice",
    "difficulty": 2,
    "stem": "若F'(x)=1/√(1-x²)，F(1)=3π/2，则F(x)=（ ）",
    "answer": "D",
    "analysis": "F(x)=∫dx/√(1-x²)=arcsinx+c。由F(1)=arcsin1+c=π/2+c=3π/2，得c=π。故F(x)=arcsinx+π。故选D。",
    "options": [
      "arcsinx",
      "arcsinx+c",
      "arccosx+π",
      "arcsinx+π"
    ],
    "id": "q207"
  },
  {
    "no": 206,
    "chapter": 3,
    "kp": "k11",
    "type": "choice",
    "difficulty": 2,
    "stem": "已知∫e^x f(x)dx=e^x sinx+c，则∫f(x)dx=（ ）",
    "answer": "C",
    "analysis": "两边对x求导：e^x f(x)=(e^x sinx)'=e^x sinx+e^x cosx，故f(x)=sinx+cosx。∫f(x)dx=∫(sinx+cosx)dx=-cosx+sinx+c。故选C。",
    "options": [
      "sinx+c",
      "cosx+c",
      "-cosx+sinx+c",
      "cosx+sinx+c"
    ],
    "id": "q208"
  },
  {
    "no": 207,
    "chapter": 3,
    "kp": "k11",
    "type": "choice",
    "difficulty": 1,
    "stem": "在下列等式中，正确的结果是（ ）",
    "answer": "C",
    "analysis": "A、B均缺积分常数c；D中微分与积分不匹配。由微积分基本定理，(d/dx)∫f(x)dx=f(x)。故选C。",
    "options": [
      "∫f'(x)dx=f(x)",
      "∫df(x)=f(x)",
      "(d/dx)∫f(x)dx=f(x)",
      "d∫f(x)dx=f(x)"
    ],
    "id": "q209"
  },
  {
    "no": 208,
    "chapter": 3,
    "kp": "k12",
    "type": "choice",
    "difficulty": 2,
    "stem": "设F(x)是f(x)的一个原函数，则∫e^(-x)f(e^(-x))dx=（ ）",
    "answer": "B",
    "analysis": "令u=e^(-x)，则du=-e^(-x)dx，故∫f(e^(-x))e^(-x)dx=-∫f(u)du=-F(u)+c=-F(e^(-x))+c。故选B。",
    "options": [
      "F(e^(-x))+c",
      "-F(e^(-x))+c",
      "F(e^x)+c",
      "-F(e^x)+c"
    ],
    "id": "q210"
  },
  {
    "no": 209,
    "chapter": 3,
    "kp": "k11",
    "type": "choice",
    "difficulty": 2,
    "stem": "设f'(sin²x)=cos²x，则f(x)=（ ）",
    "answer": "B",
    "analysis": "f'(sin²x)=cos²x=1-sin²x。令t=sin²x，则f'(t)=1-t，故f(x)=∫(1-x)dx=x-x²/2+c。故选B。",
    "options": [
      "sinx-(1/2)sin⁴x+c",
      "x-x²/2+c",
      "sin²x-(1/2)sin⁴x+c",
      "x²-x⁴/2+c"
    ],
    "id": "q211"
  },
  {
    "no": 210,
    "chapter": 3,
    "kp": "k12",
    "type": "choice",
    "difficulty": 2,
    "stem": "设f(x)=e^(-x)，则∫f'(lnx)/x dx=（ ）",
    "answer": "B",
    "analysis": "f'(x)=-e^(-x)，故f'(lnx)=-e^(-lnx)=-1/x。于是∫f'(lnx)/x dx=∫(-1/x)/x dx=∫(-1/x²)dx=1/x+c。故选B。",
    "options": [
      "-1/x+c",
      "1/x+c",
      "-lnx+c",
      "lnx+c"
    ],
    "id": "q212"
  },
  {
    "no": 211,
    "chapter": 3,
    "kp": "k12",
    "type": "choice",
    "difficulty": 2,
    "stem": "∫(e^(3x)+1)/(e^x+1)dx=（ ）",
    "answer": "C",
    "analysis": "令u=e^x，则(e^(3x)+1)/(e^x+1)=(u³+1)/(u+1)=u²-u+1=e^(2x)-e^x+1。故∫=(1/2)e^(2x)-e^x+x+c。故选C。",
    "options": [
      "(1/2)e^(2x)+e^x+x+c",
      "(1/2)e^(2x)+e^x+c",
      "(1/2)e^(2x)-e^x+x+c",
      "(1/2)e^(2x)-e^x+c"
    ],
    "id": "q213"
  },
  {
    "no": 212,
    "chapter": 3,
    "kp": "k11",
    "type": "choice",
    "difficulty": 2,
    "stem": "设F(x)是f(x)的一个原函数，则必有（ ）",
    "answer": "A",
    "analysis": "若F为偶函数，则F'=f为奇函数；反之若f为奇函数，则∫₀ˣf(t)dt为偶函数，F(x)=∫₀ˣf(t)dt+F(0)仍为偶函数。故A正确。B中f偶时F=奇函数+常数，未必为奇；C中f周期时F未必周期（如f=1+cosx）；D中F单调只说明f不变号，f未必单调。",
    "options": [
      "F(x)是偶函数⇔f(x)是奇函数",
      "F(x)是奇函数⇔f(x)是偶函数",
      "F(x)是周期函数⇔f(x)是周期函数",
      "F(x)是单调函数⇔f(x)是单调函数"
    ],
    "id": "q214"
  },
  {
    "no": 213,
    "chapter": 3,
    "kp": "k14",
    "type": "choice",
    "difficulty": 2,
    "stem": "设函数f(x)为连续函数且f(x)=4x-∫₀¹f(t)dt，则∫₀¹f(x)dx=（ ）",
    "answer": "A",
    "analysis": "设A=∫₀¹f(t)dt（常数），则f(x)=4x-A。两边在[0,1]积分：A=∫₀¹(4x-A)dx=2-A，故A=1。即∫₀¹f(x)dx=1。故选A。",
    "options": [
      "1",
      "2",
      "3",
      "4"
    ],
    "id": "q215"
  },
  {
    "no": 214,
    "chapter": 3,
    "kp": "k14",
    "type": "choice",
    "difficulty": 2,
    "stem": "设I=∫₀^(π/4)ln(sinx)dx，J=∫₀^(π/4)ln(cotx)dx，K=∫₀^(π/4)ln(cosx)dx，则I,J,K的关系为（ ）",
    "answer": "B",
    "analysis": "在(0,π/4)上，0<sinx<cosx<1，故ln(sinx)<ln(cosx)<0，即I<K<0；又cotx>1，故ln(cotx)>0，J>0。因此I<K<J。故选B。",
    "options": [
      "I<J<K",
      "I<K<J",
      "J<I<K",
      "K<J<I"
    ],
    "id": "q216"
  },
  {
    "no": 215,
    "chapter": 3,
    "kp": "k15",
    "type": "choice",
    "difficulty": 1,
    "stem": "∫₋π^π x²sinx dx=（ ）",
    "answer": "D",
    "analysis": "x²为偶函数，sinx为奇函数，乘积x²sinx为奇函数，在对称区间[-π,π]上积分为0。故选D。",
    "options": [
      "π",
      "-π",
      "1",
      "0"
    ],
    "id": "q217"
  },
  {
    "no": 216,
    "chapter": 3,
    "kp": "k15",
    "type": "choice",
    "difficulty": 1,
    "stem": "∫₋(π/2)^(π/2) (sinx)/(1+x²)·cos⁴x dx=（ ）",
    "answer": "A",
    "analysis": "sinx为奇函数，cos⁴x/(1+x²)为偶函数，乘积为奇函数，在对称区间上积分为0。故选A。",
    "options": [
      "0",
      "-π",
      "π",
      "2π"
    ],
    "id": "q218"
  },
  {
    "no": 217,
    "chapter": 3,
    "kp": "k15",
    "type": "choice",
    "difficulty": 1,
    "stem": "设f(x)为连续函数，则下列正确的是（ ）",
    "answer": "B",
    "analysis": "由变上限积分求导定理，(d/dx)∫ₐˣf(t)dt=f(x)。A中积分限为常数，导数为0；C、D均错误。故选B。",
    "options": [
      "(d/dx)∫ₐᵇf(x)dx=f(x)",
      "(d/dx)∫ₐˣf(t)dt=f(x)",
      "(d/dx)∫ₐˣf(t)dt=-f(a)",
      "(d/dx)∫ₐˣf(t)dt=f(x)-f(a)"
    ],
    "id": "q219"
  },
  {
    "no": 218,
    "chapter": 3,
    "kp": "k15",
    "type": "choice",
    "difficulty": 2,
    "stem": "设φ(x)=∫₀^(x²)(1+sin²t)dt，则φ'(x)=（ ）",
    "answer": "D",
    "analysis": "由复合函数求导：φ'(x)=(1+sin²(x²))·(x²)'=2x(1+sin²x²)。故选D。",
    "options": [
      "2xsin²x²",
      "2x(1+sin²x)",
      "2x(x²+sin²x²)",
      "2x(1+sin²x²)"
    ],
    "id": "q220"
  },
  {
    "no": 219,
    "chapter": 3,
    "kp": "k15",
    "type": "choice",
    "difficulty": 2,
    "stem": "设f(x)连续，F(x)=∫₀^(x²)f(t²)dt，则F'(x)=（ ）",
    "answer": "C",
    "analysis": "F'(x)=f((x²)²)·(x²)'=f(x⁴)·2x=2xf(x⁴)。故选C。",
    "options": [
      "f(x⁴)",
      "x²f(x⁴)",
      "2xf(x⁴)",
      "2xf(x²)"
    ],
    "id": "q221"
  },
  {
    "no": 220,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 1,
    "stem": "求不定积分∫dx/(xlnx)",
    "answer": "ln|lnx|+c",
    "analysis": "令u=lnx，则du=dx/x。∫dx/(xlnx)=∫du/u=ln|u|+c=ln|lnx|+c。",
    "id": "q222"
  },
  {
    "no": 221,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 2,
    "stem": "求不定积分∫cos³(x/2)dx",
    "answer": "2sin(x/2)-(2/3)sin³(x/2)+c",
    "analysis": "cos³(x/2)=cos(x/2)(1-sin²(x/2))。令u=sin(x/2)，du=(1/2)cos(x/2)dx，原式=2∫(1-u²)du=2u-(2/3)u³+c=2sin(x/2)-(2/3)sin³(x/2)+c。",
    "id": "q223"
  },
  {
    "no": 222,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 3,
    "stem": "求不定积分∫3x²√(1-x²)dx",
    "answer": "(3/8)arcsinx-(3/8)x√(1-x²)(1-2x²)+c",
    "analysis": "令x=sint，dx=cost dt，√(1-x²)=cost。原式=3∫sin²t cos²t dt=(3/4)∫sin²(2t)dt=(3/8)∫(1-cos4t)dt=(3/8)t-(3/32)sin4t+c。由sint=x，cost=√(1-x²)，sin4t=4x√(1-x²)(1-2x²)，故原式=(3/8)arcsinx-(3/8)x√(1-x²)(1-2x²)+c。",
    "id": "q224"
  },
  {
    "no": 223,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 1,
    "stem": "求不定积分∫(arcsinx)²/√(1-x²)dx",
    "answer": "(arcsinx)³/3+c",
    "analysis": "令u=arcsinx，du=dx/√(1-x²)，原式=∫u²du=u³/3+c=(arcsinx)³/3+c。",
    "id": "q225"
  },
  {
    "no": 224,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 1,
    "stem": "求不定积分∫3x³/(1-x⁴)dx",
    "answer": "-(3/4)ln|1-x⁴|+c",
    "analysis": "令u=1-x⁴，du=-4x³dx，原式=-(3/4)∫du/u=-(3/4)ln|u|+c=-(3/4)ln|1-x⁴|+c。",
    "id": "q226"
  },
  {
    "no": 225,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 1,
    "stem": "求不定积分∫(1+cosx)/(x+sinx)dx",
    "answer": "ln|x+sinx|+c",
    "analysis": "令u=x+sinx，du=(1+cosx)dx，原式=∫du/u=ln|u|+c=ln|x+sinx|+c。",
    "id": "q227"
  },
  {
    "no": 226,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 2,
    "stem": "求不定积分∫x²dx/∜(1-2x³)",
    "answer": "-(2/9)(1-2x³)^(3/4)+c",
    "analysis": "令u=1-2x³，du=-6x²dx，原式=-(1/6)∫u^(-1/4)du=-(1/6)·(4/3)u^(3/4)+c=-(2/9)(1-2x³)^(3/4)+c。",
    "id": "q228"
  },
  {
    "no": 227,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 1,
    "stem": "求不定积分∫dx/(x²-2x+2)",
    "answer": "arctan(x-1)+c",
    "analysis": "x²-2x+2=(x-1)²+1。令u=x-1，原式=∫du/(u²+1)=arctan u+c=arctan(x-1)+c。",
    "id": "q229"
  },
  {
    "no": 228,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 2,
    "stem": "求不定积分∫sinxcosx/(1+sin⁴x)dx",
    "answer": "(1/2)arctan(sin²x)+c",
    "analysis": "令u=sin²x，du=2sinxcosx dx，原式=(1/2)∫du/(1+u²)=(1/2)arctan u+c=(1/2)arctan(sin²x)+c。",
    "id": "q230"
  },
  {
    "no": 229,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 2,
    "stem": "求不定积分∫dx/(e^x-e^(-x))",
    "answer": "(1/2)ln|(e^x-1)/(e^x+1)|+c",
    "analysis": "原式=∫e^x dx/(e^(2x)-1)。令u=e^x，du=e^x dx，原式=∫du/(u²-1)=(1/2)ln|(u-1)/(u+1)|+c=(1/2)ln|(e^x-1)/(e^x+1)|+c。",
    "id": "q231"
  },
  {
    "no": 230,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 1,
    "stem": "求不定积分∫tan³x sec²x dx",
    "answer": "tan⁴x/4+c",
    "analysis": "令u=tanx，du=sec²x dx，原式=∫u³du=u⁴/4+c=tan⁴x/4+c。",
    "id": "q232"
  },
  {
    "no": 231,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 2,
    "stem": "求不定积分∫dx/(√x(1+x))",
    "answer": "2arctan√x+c",
    "analysis": "令u=√x，则x=u²，dx=2u du，原式=∫2u du/(u(1+u²))=2∫du/(1+u²)=2arctan u+c=2arctan√x+c。",
    "id": "q233"
  },
  {
    "no": 232,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 2,
    "stem": "求不定积分∫dx/(1+√(x+1))",
    "answer": "2√(x+1)-2ln(1+√(x+1))+c",
    "analysis": "令t=√(x+1)，x=t²-1，dx=2t dt。原式=∫2t/(1+t)dt=2∫[1-1/(1+t)]dt=2t-2ln(1+t)+c=2√(x+1)-2ln(1+√(x+1))+c。",
    "id": "q234"
  },
  {
    "no": 233,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 3,
    "stem": "求不定积分∫√(x²+a²)/x⁴ dx (a>0)",
    "answer": "-(x²+a²)^(3/2)/(3a²x³)+c",
    "analysis": "令x=atant，√(x²+a²)=asect，dx=asec²t dt，x⁴=a⁴tan⁴t。原式=(1/a²)∫sec³t/tan⁴t dt=(1/a²)∫cost/sin⁴t dt=-(1/(3a²sin³t))+c。因sint=x/√(x²+a²)，故原式=-(x²+a²)^(3/2)/(3a²x³)+c。",
    "id": "q235"
  },
  {
    "no": 234,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 2,
    "stem": "求不定积分∫dx/(x²√(1-x²))",
    "answer": "-√(1-x²)/x+c",
    "analysis": "令x=sint，dx=cost dt，√(1-x²)=cost。原式=∫cost dt/(sin²t·cost)=∫csc²t dt=-cott+c=-√(1-x²)/x+c。",
    "id": "q236"
  },
  {
    "no": 235,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 1,
    "stem": "求不定积分∫dx/(√(2x-3)+1)",
    "answer": "√(2x-3)-ln(√(2x-3)+1)+c",
    "analysis": "令t=√(2x-3)，则x=(t²+3)/2，dx=t dt。原式=∫t/(t+1)dt=∫[1-1/(t+1)]dt=t-ln(t+1)+c=√(2x-3)-ln(√(2x-3)+1)+c。",
    "id": "q237"
  },
  {
    "no": 236,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 2,
    "stem": "求不定积分∫x²dx/√(a²-x²) (a>0)",
    "answer": "(a²/2)arcsin(x/a)-(x/2)√(a²-x²)+c",
    "analysis": "令x=asint，dx=acost dt，√(a²-x²)=acost。原式=a²∫sin²t dt=a²(t/2-sin2t/4)+c=(a²/2)arcsin(x/a)-(x/2)√(a²-x²)+c。",
    "id": "q238"
  },
  {
    "no": 237,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 2,
    "stem": "求不定积分∫√(x²-9)/x dx",
    "answer": "√(x²-9)-3arctan(√(x²-9)/3)+c",
    "analysis": "令x=3sect，√(x²-9)=3tant，dx=3sect tant dt。原式=3∫tan²t dt=3∫(sec²t-1)dt=3(tant-t)+c=√(x²-9)-3arctan(√(x²-9)/3)+c。",
    "id": "q239"
  },
  {
    "no": 238,
    "chapter": 3,
    "kp": "k13",
    "type": "solve",
    "difficulty": 1,
    "stem": "求不定积分∫xsinx dx",
    "answer": "-xcosx+sinx+c",
    "analysis": "分部积分：取u=x，dv=sinx dx，则du=dx，v=-cosx。原式=-xcosx+∫cosx dx=-xcosx+sinx+c。",
    "id": "q240"
  },
  {
    "no": 239,
    "chapter": 3,
    "kp": "k13",
    "type": "solve",
    "difficulty": 1,
    "stem": "求不定积分∫xe^(-x)dx",
    "answer": "-(x+1)e^(-x)+c",
    "analysis": "分部积分：取u=x，dv=e^(-x)dx，则原式=-xe^(-x)+∫e^(-x)dx=-xe^(-x)-e^(-x)+c=-(x+1)e^(-x)+c。",
    "id": "q241"
  },
  {
    "no": 240,
    "chapter": 3,
    "kp": "k13",
    "type": "solve",
    "difficulty": 2,
    "stem": "求不定积分∫arcsinx dx",
    "answer": "xarcsinx+√(1-x²)+c",
    "analysis": "分部积分：原式=xarcsinx-∫x/√(1-x²)dx=xarcsinx+√(1-x²)+c。",
    "id": "q242"
  },
  {
    "no": 241,
    "chapter": 3,
    "kp": "k13",
    "type": "solve",
    "difficulty": 1,
    "stem": "求不定积分∫te^(-2t)dt",
    "answer": "-(1/4)(2t+1)e^(-2t)+c",
    "analysis": "分部积分：原式=-(1/2)te^(-2t)+(1/2)∫e^(-2t)dt=-(1/2)te^(-2t)-(1/4)e^(-2t)+c=-(1/4)(2t+1)e^(-2t)+c。",
    "id": "q243"
  },
  {
    "no": 242,
    "chapter": 3,
    "kp": "k13",
    "type": "solve",
    "difficulty": 2,
    "stem": "求不定积分∫x²sinx dx",
    "answer": "-x²cosx+2xsinx+2cosx+c",
    "analysis": "分部积分两次：原式=-x²cosx+2∫xcosx dx=-x²cosx+2(xsinx-∫sinx dx)=-x²cosx+2xsinx+2cosx+c。",
    "id": "q244"
  },
  {
    "no": 243,
    "chapter": 3,
    "kp": "k13",
    "type": "solve",
    "difficulty": 1,
    "stem": "求不定积分∫xsin2x dx",
    "answer": "-(x/2)cos2x+(1/4)sin2x+c",
    "analysis": "分部积分：原式=-(x/2)cos2x+(1/2)∫cos2x dx=-(x/2)cos2x+(1/4)sin2x+c。",
    "id": "q245"
  },
  {
    "no": 244,
    "chapter": 3,
    "kp": "k13",
    "type": "solve",
    "difficulty": 2,
    "stem": "求不定积分∫(lnx)/√x dx",
    "answer": "2√xlnx-4√x+c",
    "analysis": "分部积分：取u=lnx，dv=x^(-1/2)dx，v=2√x。原式=2√xlnx-∫2√x·(1/x)dx=2√xlnx-2∫x^(-1/2)dx=2√xlnx-4√x+c。",
    "id": "q246"
  },
  {
    "no": 245,
    "chapter": 3,
    "kp": "k13",
    "type": "solve",
    "difficulty": 2,
    "stem": "求不定积分∫(lnx)²dx",
    "answer": "x(lnx)²-2xlnx+2x+c",
    "analysis": "分部积分：原式=x(lnx)²-2∫lnx dx=x(lnx)²-2(xlnx-x)+c=x(lnx)²-2xlnx+2x+c。",
    "id": "q247"
  },
  {
    "no": 246,
    "chapter": 3,
    "kp": "k13",
    "type": "solve",
    "difficulty": 2,
    "stem": "求不定积分∫e^(2x)cos(x/2)dx",
    "answer": "(2e^(2x)/17)[4cos(x/2)+sin(x/2)]+c",
    "analysis": "用公式∫e^(ax)cos(bx)dx=e^(ax)(acosbx+bsinbx)/(a²+b²)+c，取a=2，b=1/2，a²+b²=17/4。原式=e^(2x)[2cos(x/2)+(1/2)sin(x/2)]/(17/4)+c=(2e^(2x)/17)[4cos(x/2)+sin(x/2)]+c。",
    "id": "q248"
  },
  {
    "no": 247,
    "chapter": 3,
    "kp": "k13",
    "type": "solve",
    "difficulty": 2,
    "stem": "求不定积分∫arctan(1/x)dx",
    "answer": "xarctan(1/x)+(1/2)ln(x²+1)+c",
    "analysis": "分部积分：取u=arctan(1/x)，du=-dx/(x²+1)，dv=dx。原式=xarctan(1/x)+∫x/(x²+1)dx=xarctan(1/x)+(1/2)ln(x²+1)+c。",
    "id": "q249"
  },
  {
    "no": 248,
    "chapter": 3,
    "kp": "k13",
    "type": "solve",
    "difficulty": 1,
    "stem": "求不定积分∫ln(x+1)dx",
    "answer": "(x+1)ln(x+1)-(x+1)+c",
    "analysis": "分部积分：原式=(x+1)ln(x+1)-∫(x+1)·1/(x+1)dx=(x+1)ln(x+1)-(x+1)+c。",
    "id": "q250"
  },
  {
    "no": 249,
    "chapter": 3,
    "kp": "k13",
    "type": "solve",
    "difficulty": 2,
    "stem": "求不定积分∫xcos²x dx",
    "answer": "x²/4+(x/4)sin2x+(1/8)cos2x+c",
    "analysis": "cos²x=(1+cos2x)/2。原式=(1/2)∫x dx+(1/2)∫xcos2x dx=x²/4+(1/2)[(x/2)sin2x+(1/4)cos2x]+c=x²/4+(x/4)sin2x+(1/8)cos2x+c。",
    "id": "q251"
  },
  {
    "no": 250,
    "chapter": 3,
    "kp": "k13",
    "type": "solve",
    "difficulty": 2,
    "stem": "求不定积分∫xsinxcosx dx",
    "answer": "-(x/4)cos2x+(1/8)sin2x+c",
    "analysis": "sinxcosx=(1/2)sin2x。原式=(1/2)∫xsin2x dx=(1/2)[-(x/2)cos2x+(1/4)sin2x]+c=-(x/4)cos2x+(1/8)sin2x+c。",
    "id": "q252"
  },
  {
    "no": 251,
    "chapter": 3,
    "kp": "k13",
    "type": "solve",
    "difficulty": 3,
    "stem": "求不定积分∫arctan√x dx",
    "answer": "(x+1)arctan√x-√x+c",
    "analysis": "分部积分：原式=xarctan√x-∫x·[1/(1+x)]·[1/(2√x)]dx=xarctan√x-(1/2)∫√x/(1+x)dx。令t=√x，∫√x/(1+x)dx=2∫t²/(1+t²)dt=2(t-arctant)。故原式=xarctan√x-(t-arctant)+c=(x+1)arctan√x-√x+c。",
    "id": "q253"
  },
  {
    "no": 252,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 2,
    "stem": "求不定积分∫x⁴/(1+x²)dx",
    "answer": "x³/3-x+arctanx+c",
    "analysis": "x⁴/(1+x²)=x²-1+1/(1+x²)。原式=∫(x²-1+1/(1+x²))dx=x³/3-x+arctanx+c。",
    "id": "q254"
  },
  {
    "no": 253,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 1,
    "stem": "求不定积分∫dx/(x+x²)",
    "answer": "ln|x/(1+x)|+c",
    "analysis": "1/[x(1+x)]=1/x-1/(1+x)。原式=ln|x|-ln|1+x|+c=ln|x/(1+x)|+c。",
    "id": "q255"
  },
  {
    "no": 254,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 2,
    "stem": "求不定积分∫dx/[x(x²-1)]",
    "answer": "(1/2)ln|x²-1|-ln|x|+c",
    "analysis": "1/[x(x²-1)]=-1/x+1/[2(x-1)]+1/[2(x+1)]。原式=-ln|x|+(1/2)ln|x-1|+(1/2)ln|x+1|+c=(1/2)ln|x²-1|-ln|x|+c。",
    "id": "q256"
  },
  {
    "no": 255,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 2,
    "stem": "求不定积分∫(x+3)/(x²+2x+5)dx",
    "answer": "(1/2)ln(x²+2x+5)+arctan((x+1)/2)+c",
    "analysis": "x²+2x+5=(x+1)²+4，x+3=(1/2)(2x+2)+2。原式=(1/2)ln(x²+2x+5)+2∫dx/[(x+1)²+4]=(1/2)ln(x²+2x+5)+arctan((x+1)/2)+c。",
    "id": "q257"
  },
  {
    "no": 256,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 1,
    "stem": "求不定积分∫dx/(x²-x-6)",
    "answer": "(1/5)ln|(x-3)/(x+2)|+c",
    "analysis": "x²-x-6=(x-3)(x+2)，1/[(x-3)(x+2)]=(1/5)[1/(x-3)-1/(x+2)]。原式=(1/5)ln|(x-3)/(x+2)|+c。",
    "id": "q258"
  },
  {
    "no": 257,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 1,
    "stem": "求不定积分∫dx/[x²(1+x²)]",
    "answer": "-1/x-arctanx+c",
    "analysis": "1/[x²(1+x²)]=1/x²-1/(1+x²)。原式=-1/x-arctanx+c。",
    "id": "q259"
  },
  {
    "no": 258,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 1,
    "stem": "求不定积分∫x³/(x²+4)dx",
    "answer": "x²/2-2ln(x²+4)+c",
    "analysis": "x³/(x²+4)=x-4x/(x²+4)。原式=x²/2-2ln(x²+4)+c。",
    "id": "q260"
  },
  {
    "no": 259,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 1,
    "stem": "求不定积分∫dx/(x²+4x+5)",
    "answer": "arctan(x+2)+c",
    "analysis": "x²+4x+5=(x+2)²+1。原式=∫dx/[(x+2)²+1]=arctan(x+2)+c。",
    "id": "q261"
  },
  {
    "no": 260,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 2,
    "stem": "求不定积分∫dx/[x(x²+2)]",
    "answer": "(1/2)ln|x|-(1/4)ln(x²+2)+c",
    "analysis": "1/[x(x²+2)]=(1/2)[1/x-x/(x²+2)]。原式=(1/2)ln|x|-(1/4)ln(x²+2)+c。",
    "id": "q262"
  },
  {
    "no": 261,
    "chapter": 3,
    "kp": "k12",
    "type": "solve",
    "difficulty": 2,
    "stem": "求不定积分∫dx/[x(x⁶+4)]",
    "answer": "(1/4)ln|x|-(1/24)ln(x⁶+4)+c",
    "analysis": "1/[x(x⁶+4)]=(1/4)[1/x-x⁵/(x⁶+4)]。原式=(1/4)ln|x|-(1/4)·(1/6)ln(x⁶+4)+c=(1/4)ln|x|-(1/24)ln(x⁶+4)+c。",
    "id": "q263"
  },
  {
    "no": 262,
    "chapter": 3,
    "kp": "k14",
    "type": "fill",
    "difficulty": 1,
    "stem": "根据定积分的性质，比较积分值的大小。(1)∫₀¹x²dx ___ ∫₀¹x³dx；(2)∫₃⁴lnx dx ___ ∫₃⁴(lnx)²dx",
    "answer": "(1)>；(2)<",
    "analysis": "(1)在(0,1)内x²>x³，由保序性∫₀¹x²dx>∫₀¹x³dx。(2)在(3,4)上lnx>lne=1，故(lnx)²>lnx，因此∫₃⁴lnx dx<∫₃⁴(lnx)²dx。",
    "id": "q264"
  },
  {
    "no": 263,
    "chapter": 3,
    "kp": "k15",
    "type": "fill",
    "difficulty": 1,
    "stem": "已知F(x)=∫₀ˣ√(1+t²)dt，则F'(x)=___",
    "answer": "√(1+x²)",
    "analysis": "由变上限积分求导定理，F'(x)=√(1+x²)。",
    "id": "q265"
  },
  {
    "no": 264,
    "chapter": 3,
    "kp": "k15",
    "type": "fill",
    "difficulty": 2,
    "stem": "已知y=∫₀ˣ xf'(t)dt，则dy/dx=___",
    "answer": "f(x)-f(0)+xf'(x)",
    "analysis": "y=x∫₀ˣf'(t)dt。由乘积求导与变上限求导：dy/dx=∫₀ˣf'(t)dt+xf'(x)=f(x)-f(0)+xf'(x)。",
    "id": "q266"
  },
  {
    "no": 265,
    "chapter": 3,
    "kp": "k15",
    "type": "fill",
    "difficulty": 1,
    "stem": "(d/dx)∫ₓᵃ(sint)/t dt=___",
    "answer": "-(sinx)/x",
    "analysis": "下限求导：d/dx∫ₓᵃf(t)dt=-f(x)，故结果为-(sinx)/x。",
    "id": "q267"
  },
  {
    "no": 266,
    "chapter": 3,
    "kp": "k15",
    "type": "fill",
    "difficulty": 2,
    "stem": "定积分∫₋₁¹(2+sinx)/(1+x²)dx的值为___",
    "answer": "π",
    "analysis": "拆成∫₋₁¹2/(1+x²)dx+∫₋₁¹sinx/(1+x²)dx。第二项被积函数为奇函数，积分为0；第一项=2[arctanx]₋₁¹=2(π/4+π/4)=π。",
    "id": "q268"
  },
  {
    "no": 267,
    "chapter": 3,
    "kp": "k14",
    "type": "fill",
    "difficulty": 2,
    "stem": "设f(x)为连续函数，则∫₋₂²[f(x)+f(-x)+x]x³dx=___",
    "answer": "64/5",
    "analysis": "[f(x)+f(-x)]为偶函数，乘x³（奇函数）后为奇函数，对称区间积分为0；x·x³=x⁴为偶函数，∫₋₂²x⁴dx=2∫₀²x⁴dx=2·32/5=64/5。",
    "id": "q269"
  },
  {
    "no": 268,
    "chapter": 3,
    "kp": "k15",
    "type": "fill",
    "difficulty": 2,
    "stem": "∫₋ₐᵃ(sinhx+√(a²-x²))dx=___",
    "answer": "πa²/2",
    "analysis": "sinhx为奇函数，对称区间积分为0；∫₋ₐᵃ√(a²-x²)dx为半径a的上半圆面积=πa²/2。",
    "id": "q270"
  },
  {
    "no": 269,
    "chapter": 3,
    "kp": "k15",
    "type": "fill",
    "difficulty": 2,
    "stem": "设φ(x)=∫₀^(x²)tsin²t dt，则φ'(x)=___",
    "answer": "2x³sin²(x²)",
    "analysis": "φ'(x)=(x²)sin²(x²)·(x²)'=x²sin²(x²)·2x=2x³sin²(x²)。",
    "id": "q271"
  },
  {
    "no": 270,
    "chapter": 3,
    "kp": "k15",
    "type": "fill",
    "difficulty": 2,
    "stem": "lim(x→0)[∫₀ˣln(1+t)dt]/(1-cosx)=___",
    "answer": "1",
    "analysis": "洛必达法则：分子导数ln(1+x)∼x，分母导数sinx∼x，极限=1。也可用等价无穷小：∫₀ˣln(1+t)dt∼x²/2，1-cosx∼x²/2，比值趋于1。",
    "id": "q272"
  },
  {
    "no": 271,
    "chapter": 3,
    "kp": "k15",
    "type": "fill",
    "difficulty": 3,
    "stem": "lim(x→0)[∫₀ˣsint·ln(1+2t)dt]/[x²sin(√(1-2x)-1)]=___",
    "answer": "-2/3",
    "analysis": "分子∼∫₀ˣt·2t dt=2x³/3；分母中√(1-2x)-1∼-x，sin(√(1-2x)-1)∼-x，故分母∼-x³。极限=(2x³/3)/(-x³)=-2/3。",
    "id": "q273"
  },
  {
    "no": 272,
    "chapter": 3,
    "kp": "k15",
    "type": "fill",
    "difficulty": 3,
    "stem": "设函数f(x)连续，且∫₀ˣtf(2x-t)dt=(1/2)arctanx²，已知f(1)=1，则∫₁²f(x)dx=___",
    "answer": "3/4",
    "analysis": "令u=2x-t，原式=∫ₓ^(2x)(2x-u)f(u)du。两边对x求导（变限积分求导）：-xf(x)+2∫ₓ^(2x)f(u)du=x/(1+x⁴)。取x=1：-f(1)+2∫₁²f(u)du=1/2，代入f(1)=1得2∫₁²f=3/2，故∫₁²f(x)dx=3/4。",
    "id": "q274"
  },
  {
    "no": 273,
    "chapter": 3,
    "kp": "k15",
    "type": "fill",
    "difficulty": 1,
    "stem": "∫₀ᵃxe^(x²)dx=___",
    "answer": "(e^(a²)-1)/2",
    "analysis": "令u=x²，du=2xdx，原式=(1/2)[e^(x²)]₀ᵃ=(e^(a²)-1)/2。",
    "id": "q275"
  },
  {
    "no": 274,
    "chapter": 3,
    "kp": "k15",
    "type": "fill",
    "difficulty": 2,
    "stem": "∫₋∞^(+∞)dx/(x²+2x+2)=___",
    "answer": "π",
    "analysis": "x²+2x+2=(x+1)²+1，原式=[arctan(x+1)]₋∞^(+∞)=π/2-(-π/2)=π。",
    "id": "q276"
  },
  {
    "no": 275,
    "chapter": 3,
    "kp": "k15",
    "type": "fill",
    "difficulty": 2,
    "stem": "∫₁^e dx/[x(x²+1)]=___",
    "answer": "1-(1/2)ln[(e²+1)/2]",
    "analysis": "1/[x(x²+1)]=1/x-x/(x²+1)。原式=[lnx-(1/2)ln(x²+1)]₁^e=1-(1/2)ln(e²+1)+(1/2)ln2=1-(1/2)ln[(e²+1)/2]。",
    "id": "q277"
  },
  {
    "no": 276,
    "chapter": 3,
    "kp": "k15",
    "type": "fill",
    "difficulty": 1,
    "stem": "∫₁^∞ dx/x⁴=___",
    "answer": "1/3",
    "analysis": "∫₁^∞x^(-4)dx=[-1/(3x³)]₁^∞=0+1/3=1/3。",
    "id": "q278"
  },
  {
    "no": 277,
    "chapter": 3,
    "kp": "k15",
    "type": "choice",
    "difficulty": 2,
    "stem": "下列广义积分发散的是（ ）【第1组】",
    "answer": "C",
    "analysis": "A收敛于π；B收敛于π/2；C中∫(lnx)/x dx=(lnx)²/2，当x→∞时趋于∞，发散；D收敛于1/2021。故选C。",
    "options": [
      "∫₋∞^(+∞)dx/(1+x²)",
      "∫₀¹dx/√(1-x²)",
      "∫ₑ^∞(lnx)/x dx",
      "∫₀^∞e^(-2021x)dx"
    ],
    "id": "q279"
  },
  {
    "no": 278,
    "chapter": 3,
    "kp": "k15",
    "type": "choice",
    "difficulty": 2,
    "stem": "下列积分收敛的是（ ）",
    "answer": "B",
    "analysis": "A、C中令u=lnx分别得∫₀^∞u du与∫₁^∞du/u，均发散；D中∫₁^∞du/√u发散；B中∫₁^∞du/u²收敛（=1）。故选B。",
    "options": [
      "∫₁^∞(lnx)/x dx",
      "∫ₑ^∞dx/[x(lnx)²]",
      "∫ₑ^∞dx/(xlnx)",
      "∫ₑ^∞dx/(x√(lnx))"
    ],
    "id": "q280"
  },
  {
    "no": 279,
    "chapter": 3,
    "kp": "k15",
    "type": "choice",
    "difficulty": 2,
    "stem": "下列广义积分发散的是（ ）【第2组】",
    "answer": "A",
    "analysis": "A中∫₀¹dx/x=[lnx]₀¹发散（ln0→-∞）；B收敛于π/2；C收敛于1；D中∫₁^∞du/u²收敛。故选A。",
    "options": [
      "∫₀¹dx/x",
      "∫₀¹dx/√(1-x²)",
      "∫₀^∞e^(-x)dx",
      "∫ₑ^∞dx/(xln²x)"
    ],
    "id": "q281"
  },
  {
    "no": 280,
    "chapter": 3,
    "kp": "k15",
    "type": "choice",
    "difficulty": 2,
    "stem": "下列广义积分收敛的是（ ）",
    "answer": "A",
    "analysis": "A中∫₀¹lnx dx=[xlnx-x]₀¹=-1，收敛；B为∫₀¹x^(-3/2)dx发散；C发散；D中x→-∞时e^(-3x)→∞，发散。故选A。",
    "options": [
      "∫₀¹lnx dx",
      "∫₀¹dx/(x√x)",
      "∫₁^∞(lnx)/x dx",
      "∫₋∞^(+∞)e^(-3x)dx"
    ],
    "id": "q282"
  },
  {
    "no": 281,
    "chapter": 3,
    "kp": "k11",
    "type": "choice",
    "difficulty": 2,
    "stem": "已知∫f(x)dx=F(x)+c，F(1)=1，f(1)=F'(0)=0，则∫₀¹xf'(x)dx=（ ）",
    "answer": "B",
    "analysis": "分部积分：∫₀¹xf'(x)dx=[xf(x)]₀¹-∫₀¹f(x)dx=f(1)-[F(1)-F(0)]。按题意F(0)=0（即f(1)=F(0)=0）、F(1)=1、f(1)=0，故原式=0-(1-0)=-1。故选B。",
    "options": [
      "1",
      "-1",
      "0",
      "xf(x)-F(x)+c"
    ],
    "id": "q283"
  },
  {
    "no": 282,
    "chapter": 3,
    "kp": "k15",
    "type": "choice",
    "difficulty": 2,
    "stem": "设F(x)=x²/(x-a)∫ₐˣf(t)dt，其中f(x)为连续函数，则lim(x→a)F(x)=（ ）",
    "answer": "B",
    "analysis": "lim(x→a)F(x)=lim x²·lim[∫ₐˣf(t)dt/(x-a)]=a²·f(a)（后者由导数定义或洛必达法则）。故选B。",
    "options": [
      "a²",
      "a²f(a)",
      "0",
      "不存在"
    ],
    "id": "q284"
  },
  {
    "no": 283,
    "chapter": 3,
    "kp": "k14",
    "type": "fill",
    "difficulty": 2,
    "stem": "lim(n→∞)Σ(i=1 to n)√(i/n)·(1/n)表示的定积分为___",
    "answer": "∫₀¹√x dx",
    "analysis": "这是把[0,1]作n等分、取右端点xi=i/n的黎曼和，极限为∫₀¹√x dx（其值为2/3）。",
    "id": "q285"
  },
  {
    "no": 284,
    "chapter": 3,
    "kp": "k14",
    "type": "fill",
    "difficulty": 2,
    "stem": "求极限lim(n→∞)(1/n²)(√n+√(2n)+…+√(n²))=___",
    "answer": "2/3",
    "analysis": "原式=(1/n²)Σ√(kn)=(1/n)Σ√(k/n)→∫₀¹√x dx=2/3。",
    "id": "q286"
  },
  {
    "no": 285,
    "chapter": 3,
    "kp": "k14",
    "type": "fill",
    "difficulty": 2,
    "stem": "lim(n→∞)(1/n)[cos(π/n)+cos(2π/n)+…+cos(nπ)]=___",
    "answer": "0",
    "analysis": "这是∫₀¹cos(πx)dx的黎曼和，积分=[sin(πx)/π]₀¹=0。",
    "id": "q287"
  },
  {
    "no": 286,
    "chapter": 3,
    "kp": "k14",
    "type": "fill",
    "difficulty": 2,
    "stem": "估计积分∫₋₁¹e^(-x²)dx的值",
    "answer": "2/e<∫₋₁¹e^(-x²)dx<2，近似值约为1.49",
    "analysis": "在[-1,1]上e^(-1)≤e^(-x²)≤1，由积分中值定理得2/e≤∫₋₁¹e^(-x²)dx≤2；更精确的数值约为1.4936。",
    "id": "q288"
  },
  {
    "no": 287,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 2,
    "stem": "设f(x)={x+1, x≤1；x²/2, x>1}，求∫₀²f(x)dx",
    "answer": "8/3",
    "analysis": "分段积分：∫₀¹(x+1)dx+∫₁²(x²/2)dx=[x²/2+x]₀¹+(1/6)[x³]₁²=3/2+(8-1)/6=3/2+7/6=8/3。",
    "id": "q289"
  },
  {
    "no": 288,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 2,
    "stem": "设f(x)={(1/2)sinx, 0≤x≤π；0, 其它}，求φ(x)=∫₀ˣf(t)dt",
    "answer": "φ(x)={0, x<0；(1-cosx)/2, 0≤x≤π；1, x>π}",
    "analysis": "x<0时φ(x)=0；0≤x≤π时φ(x)=∫₀ˣ(1/2)sint dt=(1-cosx)/2；x>π时φ(x)=∫₀^π(1/2)sint dt=(1/2)(1-cosπ)=1。",
    "id": "q290"
  },
  {
    "no": 289,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 2,
    "stem": "若f'(x)=|x|，且f(-2)=1，求f(x)",
    "answer": "f(x)=3+x|x|/2（即x≥0时3+x²/2，x<0时3-x²/2）",
    "analysis": "x≥0时f(x)=x²/2+C，x<0时f(x)=-x²/2+C（连续性要求常数相同）。由f(-2)=-2+C=1得C=3。故f(x)=3+x|x|/2。",
    "id": "q291"
  },
  {
    "no": 290,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 2,
    "stem": "已知f(x)={xe^(x²), -1/2≤x<1/2；-1, x≥1/2}，求定积分∫_(1/2)^2 f(x-1)dx",
    "answer": "-1/2",
    "analysis": "令u=x-1，积分限变为-1/2到1：∫₋(1/2)^(1/2)ue^(u²)du+∫_(1/2)^1(-1)du。第一项被积函数为奇函数，积分=0；第二项=-(1-1/2)=-1/2。",
    "id": "q292"
  },
  {
    "no": 291,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 2,
    "stem": "求定积分∫₀⁴(x+2)/√(2x+1)dx",
    "answer": "22/3",
    "analysis": "令t=√(2x+1)，x=(t²-1)/2，dx=t dt，x:0→4对应t:1→3。原式=∫₁³[(t²+3)/2]/t·t dt=(1/2)∫₁³(t²+3)dt=(1/2)[t³/3+3t]₁³=(1/2)[18-10/3]=22/3。",
    "id": "q293"
  },
  {
    "no": 292,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 2,
    "stem": "求定积分∫₁²2/(x³+x)dx",
    "answer": "ln(8/5)",
    "analysis": "2/(x³+x)=2[1/x-x/(x²+1)]。原式=2[lnx-(1/2)ln(x²+1)]₁²=2[(3/2)ln2-(1/2)ln5]=3ln2-ln5=ln(8/5)。",
    "id": "q294"
  },
  {
    "no": 293,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 1,
    "stem": "求定积分∫₀^(π/2)sinxcos³x dx",
    "answer": "1/4",
    "analysis": "令u=cosx，du=-sinx dx，x:0→π/2对应u:1→0。原式=-∫₁⁰u³du=∫₀¹u³du=1/4。",
    "id": "q295"
  },
  {
    "no": 294,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 1,
    "stem": "求定积分∫₋₁¹dx/√(5-4x)",
    "answer": "1",
    "analysis": "令u=5-4x，du=-4dx，x:-1→1对应u:9→1。原式=-(1/4)∫₉¹u^(-1/2)du=(1/4)∫₁⁹u^(-1/2)du=(1/2)[√u]₁⁹=(1/2)(3-1)=1。",
    "id": "q296"
  },
  {
    "no": 295,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 2,
    "stem": "求定积分∫_(π/6)^(π/2)cos²u du",
    "answer": "π/6-√3/8",
    "analysis": "cos²u=(1+cos2u)/2。原式=[u/2+sin2u/4]_(π/6)^(π/2)=π/4-(π/12+sin(π/3)/4)=π/6-√3/8。",
    "id": "q297"
  },
  {
    "no": 296,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 1,
    "stem": "求定积分∫₋₂¹dx/(11+5x)³",
    "answer": "51/512",
    "analysis": "令u=11+5x，du=5dx，x:-2→1对应u:1→16。原式=(1/5)∫₁¹⁶u^(-3)du=(1/5)[-1/(2u²)]₁¹⁶=(1/5)(1/2-1/512)=51/512。",
    "id": "q298"
  },
  {
    "no": 297,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 3,
    "stem": "求定积分∫₁^√3 dx/(x²√(1+x²))",
    "answer": "√2-2√3/3",
    "analysis": "令x=tant，dx=sec²t dt，√(1+x²)=sect，x:1→√3对应t:π/4→π/3。原式=∫cos t/sin²t dt=[-1/sint]_(π/4)^(π/3)=-2/√3+√2=√2-2√3/3。",
    "id": "q299"
  },
  {
    "no": 298,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 1,
    "stem": "求定积分∫₀^√2 √(2-x²)dx",
    "answer": "π/2",
    "analysis": "该积分表示半径√2的圆在第一象限的四分之一面积=(1/4)π(√2)²=π/2。",
    "id": "q300"
  },
  {
    "no": 299,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 2,
    "stem": "求定积分∫₂³dx/(x²+x-2)",
    "answer": "(1/3)ln(8/5)",
    "analysis": "x²+x-2=(x+2)(x-1)，1/[(x+2)(x-1)]=(1/3)[1/(x-1)-1/(x+2)]。原式=(1/3)[ln((x-1)/(x+2))]₂³=(1/3)[ln(2/5)-ln(1/4)]=(1/3)ln(8/5)。",
    "id": "q301"
  },
  {
    "no": 300,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 2,
    "stem": "求定积分∫_(√3)^1 (1+2x²)/[x²(1+x²)]dx",
    "answer": "√3/3-1-π/12",
    "analysis": "(1+2x²)/[x²(1+x²)]=1/x²+1/(1+x²)。原函数=-1/x+arctanx。原式=[-1/x+arctanx]_(√3)^1=(-1+π/4)-(-1/√3+π/3)=√3/3-1-π/12。",
    "id": "q302"
  },
  {
    "no": 301,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 2,
    "stem": "求定积分∫₁^e xlnx dx",
    "answer": "(e²+1)/4",
    "analysis": "分部积分：原式=[x²/2·lnx]₁^e-(1/2)∫₁^e x dx=e²/2-(1/4)(e²-1)=(e²+1)/4。",
    "id": "q303"
  },
  {
    "no": 302,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 2,
    "stem": "求定积分∫₁⁴(lnx)/√x dx",
    "answer": "8ln2-4",
    "analysis": "分部积分：原式=[2√xlnx]₁⁴-2∫₁⁴x^(-1/2)dx=4ln4-4[√x]₁⁴=4ln4-4=8ln2-4。",
    "id": "q304"
  },
  {
    "no": 303,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 2,
    "stem": "求定积分∫₀¹xarctanx dx",
    "answer": "π/4-1/2",
    "analysis": "分部积分：原式=[x²/2·arctanx]₀¹-(1/2)∫₀¹x²/(1+x²)dx=π/8-(1/2)∫₀¹[1-1/(1+x²)]dx=π/8-(1/2)(1-π/4)=π/4-1/2。",
    "id": "q305"
  },
  {
    "no": 304,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 3,
    "stem": "求定积分∫₀^π(xsinx)²dx",
    "answer": "π³/6-π/4",
    "analysis": "原式=∫₀^πx²(1-cos2x)/2 dx=π³/6-(1/2)∫₀^πx²cos2x dx。分部积分得∫₀^πx²cos2x dx=π/2，故原式=π³/6-π/4。",
    "id": "q306"
  },
  {
    "no": 305,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 2,
    "stem": "求广义积分∫₀^∞dx/(x²+4x+8)",
    "answer": "π/8",
    "analysis": "x²+4x+8=(x+2)²+4。原式=(1/2)[arctan((x+2)/2)]₀^∞=(1/2)(π/2-π/4)=π/8。",
    "id": "q307"
  },
  {
    "no": 306,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 1,
    "stem": "求广义积分∫₁^e dx/(x√lnx)",
    "answer": "2",
    "analysis": "令u=lnx，du=dx/x，x:1→e对应u:0→1。原式=∫₀¹du/√u=[2√u]₀¹=2。",
    "id": "q308"
  },
  {
    "no": 307,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 2,
    "stem": "设平面图形D由抛物线y=1-x²和x轴围成，求(1)D的面积；(2)该平面图形绕x轴旋转的体积",
    "answer": "(1)4/3；(2)16π/15",
    "analysis": "抛物线与x轴交于x=±1。(1)S=∫₋₁¹(1-x²)dx=2[x-x³/3]₀¹=4/3。(2)V=π∫₋₁¹(1-x²)²dx=π·2[1-2/3+1/5]=16π/15。",
    "id": "q309"
  },
  {
    "no": 308,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 2,
    "stem": "设平面图形D由y=1/x，y=x，x=3所围成，求D绕x轴旋转形成的旋转体体积",
    "answer": "8π",
    "analysis": "y=1/x与y=x交于(1,1)，区域在x∈[1,3]上上边界y=x、下边界y=1/x。V=π∫₁³[x²-(1/x)²]dx=π[x³/3+1/x]₁³=π[(9+1/3)-(1/3+1)]=8π。",
    "id": "q310"
  },
  {
    "no": 309,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 3,
    "stem": "已知曲线方程y²=8x。(1)求在点(2,4)处的法线方程；(2)求该法线与抛物线及x轴所围成的平面图形上半部分绕y轴旋转的体积",
    "answer": "(1)y=-x+6；(2)992π/15",
    "analysis": "(1)由2yy'=8得y'=4/y，在(2,4)处y'=1，法线斜率-1，法线y-4=-(x-2)即y=-x+6。(2)法线交x轴于(6,0)，抛物线交x轴于(0,0)，在y∈[0,4]上左边界x=y²/8、右边界x=6-y。V=π∫₀⁴[(6-y)²-(y²/8)²]dy=π[36y-6y²+y³/3-y⁵/320]₀⁴=π(48+64/3-16/5)=992π/15。",
    "id": "q311"
  },
  {
    "no": 310,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 3,
    "stem": "设有曲线y=√(x-1)，过原点作其切线，试求：(1)切线方程；(2)由曲线、切线及x轴围成的平面图形绕x轴旋转一周所得旋转体体积",
    "answer": "(1)y=x/2；(2)π/6",
    "analysis": "(1)设切点(a,√(a-1))，切线斜率1/(2√(a-1))，切线过原点：√(a-1)=a/(2√(a-1))→a=2，切点(2,1)，切线y=x/2。(2)区域下边界为x轴(0≤x≤1)和曲线(1≤x≤2)，上边界为切线。V=π∫₀²(x/2)²dx-π∫₁²(x-1)dx=π(2/3-1/2)=π/6。",
    "id": "q312"
  },
  {
    "no": 311,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 3,
    "stem": "过曲线y=x²(x≥0)上某点A做切线，若过点A做的切线与曲线y=x²以及x轴所围成的平面图形面积为1/12，求该平面图形绕x轴旋转形成的体积",
    "answer": "π/30",
    "analysis": "设A(a,a²)，切线y=2ax-a²，交x轴于x=a/2。面积S=∫₀^(a/2)x²dx+∫_(a/2)^a(x-a)²dx=a³/24+a³/24=a³/12=1/12，得a=1。体积V=π∫₀^(1/2)x⁴dx+π∫_(1/2)^1[x⁴-(2x-1)²]dx=π/160+13π/480=π/30。",
    "id": "q313"
  },
  {
    "no": 312,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 3,
    "stem": "设D₁是由抛物线y=2x²和直线x=a，x=2及y=0所围成的平面区域；D₂是由抛物线y=2x²和直线x=a，y=0所围成的平面区域，其中0<a<2。(1)求D₁绕x轴旋转的体积V₁和D₂绕y轴旋转的体积V₂；(2)a为何值时V₁+V₂最大？并求最大值",
    "answer": "(1)V₁=(4π/5)(32-a⁵)，V₂=πa⁴；(2)a=1时最大，最大值为129π/5",
    "analysis": "(1)V₁=π∫ₐ²(2x²)²dx=(4π/5)(32-a⁵)；D₂为0≤x≤a、0≤y≤2x²，绕y轴用柱壳法V₂=2π∫₀^a x·2x²dx=πa⁴。(2)令f(a)=V₁+V₂=π[128/5+a⁴-(4/5)a⁵]，f'(a)=π(4a³-4a⁴)=4πa³(1-a)。在(0,1)增、(1,2)减，a=1时最大，最大值=π[128/5+1-4/5]=129π/5。",
    "id": "q314"
  },
  {
    "no": 313,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 2,
    "stem": "设平面图形D是由曲线y=e^x，直线y=e及y轴所围成，求(1)平面图形D的面积；(2)平面图形D绕y轴旋转一周所形成的旋转体体积",
    "answer": "(1)1；(2)π(e-2)",
    "analysis": "y=e^x与y=e交于x=1，区域为0≤x≤1、e^x≤y≤e。(1)S=∫₀¹(e-e^x)dx=e-(e-1)=1。(2)柱壳法V=2π∫₀¹x(e-e^x)dx=2π(e/2-1)=π(e-2)；也可用圆盘法V=π∫₁^e(lny)²dy=π(e-2)。",
    "id": "q315"
  },
  {
    "no": 314,
    "chapter": 3,
    "kp": "k15",
    "type": "solve",
    "difficulty": 2,
    "stem": "设平面图形由曲线y=e^x及直线y=e，x=0所围成，求(1)此平面图形的面积；(2)平面图形绕x轴旋转一周所得旋转体的体积",
    "answer": "(1)1；(2)π(e²+1)/2",
    "analysis": "区域同313题：0≤x≤1、e^x≤y≤e。(1)S=∫₀¹(e-e^x)dx=1。(2)V=π∫₀¹[e²-(e^x)²]dx=π[e²x-e^(2x)/2]₀¹=π(e²-(e²-1)/2)=π(e²+1)/2。",
    "id": "q316"
  },
  {
    "id": "q317",
    "chapter": 3,
    "kp": "k14",
    "type": "choice",
    "difficulty": 1,
    "stem": "∫_{−1}¹ x³ dx = （  ）",
    "options": [
      "0",
      "1",
      "2",
      "1/2"
    ],
    "answer": "A",
    "analysis": "x³ 是奇函数，在对称区间 [−1,1] 上积分为 0。"
  },
  {
    "no": 319,
    "chapter": 4,
    "kp": "k17",
    "type": "choice",
    "difficulty": 1,
    "stem": "微分方程 xdy−2ydx=0 满足条件 y(1)=−1 的特解是（ ）",
    "answer": "D",
    "analysis": "方程化为 dy/dx=2y/x，分离变量得 dy/y=2dx/x，积分得 ln|y|=2ln|x|+C，即 y=Cx²。由 y(1)=−1 得 C=−1，故特解为 y=−x²，选 D。",
    "options": [
      "y=1/x²",
      "y=−1/x²",
      "y=x²",
      "y=−x²"
    ],
    "id": "q318"
  },
  {
    "no": 320,
    "chapter": 4,
    "kp": "k17",
    "type": "choice",
    "difficulty": 2,
    "stem": "满足 f(x)+2∫₀ˣ f(t)dt=x² 的函数 f(x) 为（ ）",
    "answer": "A",
    "analysis": "令 F(x)=∫₀ˣf(t)dt，则 f+2F=x²。两边求导：f′+2f=2x，这是一阶线性方程。通解 f=e^(−2x)[∫2xe^(2x)dx+C]=e^(−2x)(xe^(2x)−(1/2)e^(2x)+C)=x−1/2+Ce^(−2x)。由原式取 x=0 得 f(0)=0，故 C=1/2。所以 f(x)=(1/2)e^(−2x)+x−1/2，选 A。",
    "options": [
      "(1/2)e^(−2x)+x−1/2",
      "(1/2)e^(−2x)+x−1/2 的相反形式 (1/2)e^(−2x)+x+1/2",
      "−(1/2)e^(−2x)+x+1/2",
      "(1/2)e^x+x−1/2"
    ],
    "id": "q319"
  },
  {
    "no": 321,
    "chapter": 4,
    "kp": "k16",
    "type": "choice",
    "difficulty": 2,
    "stem": "设 y₁、y₂ 是 y″+P(x)y′+Q(x)y=0，而 y=c₁y₁+c₂y₂ 是方程的通解，则（ ）",
    "answer": "D",
    "analysis": "y₁、y₂ 构成通解的基础解系，必须线性无关，其朗斯基行列式 W=y₁y₂′−y₁′y₂≠0，即 y₁′y₂−y₁y₂′≠0，选 D。",
    "options": [
      "y₁′y₂+y₁y₂′=0",
      "y₁′y₂+y₁y₂′≠0",
      "y₁′y₂−y₁y₂′=0",
      "y₁′y₂−y₁y₂′≠0"
    ],
    "id": "q320"
  },
  {
    "no": 322,
    "chapter": 4,
    "kp": "k16",
    "type": "choice",
    "difficulty": 1,
    "stem": "微分方程 [y⁽⁴⁾]²+2y″+x⁵y=0 的阶数是（ ）",
    "answer": "A",
    "analysis": "微分方程的阶数是方程中所含未知函数导数的最高阶数。这里最高阶导数为 y⁽⁴⁾（四阶导数），其平方不影响阶数，故为 4 阶，选 A。",
    "options": [
      "4 阶",
      "8 阶",
      "5 阶",
      "6 阶"
    ],
    "id": "q321"
  },
  {
    "no": 323,
    "chapter": 4,
    "kp": "k17",
    "type": "choice",
    "difficulty": 2,
    "stem": "若函数 f(x) 满足关系式 f(x)=∫₀^(2x) f(t/2)dt+ln2，则 f(x) 等于（ ）",
    "answer": "B",
    "analysis": "两边对 x 求导：f′(x)=2f((2x)/2)=2f(x)，故 f(x)=Ce^(2x)。令 x=0，原式给出 f(0)=ln2，故 C=ln2，f(x)=e^(2x)ln2，选 B。",
    "options": [
      "e^x·ln2",
      "e^(2x)·ln2",
      "e^x+ln2",
      "e^(2x)+ln2"
    ],
    "id": "q322"
  },
  {
    "no": 324,
    "chapter": 4,
    "kp": "k17",
    "type": "choice",
    "difficulty": 1,
    "stem": "微分方程 y′=2xy 的通解是（ ）",
    "answer": "D",
    "analysis": "分离变量：dy/y=2x dx，积分得 ln|y|=x²+C，故 y=Ce^(x²)，选 D。",
    "options": [
      "y=Ce^x",
      "y=e^(x²)",
      "y=Cx²",
      "y=Ce^(x²)"
    ],
    "id": "q323"
  },
  {
    "no": 325,
    "chapter": 4,
    "kp": "k18",
    "type": "choice",
    "difficulty": 2,
    "stem": "设函数 y=f(x) 是微分方程 y″−2y′+4y=0 的一个解，且 f(x₀)>0，f′(x₀)=0，则 f(x) 在点 x₀（ ）",
    "answer": "C",
    "analysis": "由方程得 f″(x₀)=2f′(x₀)−4f(x₀)=−4f(x₀)<0。又 f′(x₀)=0 且二阶导数小于零，故 x₀ 是极大值点，选 C。",
    "options": [
      "某邻域内单调增加",
      "某邻域内单调减少",
      "有极大值",
      "有极小值"
    ],
    "id": "q324"
  },
  {
    "no": 326,
    "chapter": 4,
    "kp": "k18",
    "type": "choice",
    "difficulty": 2,
    "stem": "若 y₁=xsinx，y₂=sinx 为非齐次方程 y″+py′+qy=f(x) 的两个解，则 y=(x+1)sinx 为下列方程（ ）的解",
    "answer": "B",
    "analysis": "记线性微分算子为 L。由 L[y₁]=f，L[y₂]=f，得 L[y₁+y₂]=2f。而 y₁+y₂=(x+1)sinx，故 L[(x+1)sinx]=2f(x)，选 B。",
    "options": [
      "y″+py′+qy=0",
      "y″+py′+qy=2f(x)",
      "y″+py′+qy=f(x)",
      "y″+py′+qy=xf(x)"
    ],
    "id": "q325"
  },
  {
    "no": 327,
    "chapter": 4,
    "kp": "k18",
    "type": "choice",
    "difficulty": 2,
    "stem": "微分方程 4y″−12y′+9y=(3x²+2)e^(3x) 的特解 y* 可设为（ ）",
    "answer": "C",
    "analysis": "特征方程 4r²−12r+9=0，即 (2r−3)²=0，得二重根 r=3/2。非齐次项 e^(3x)(3x²+2) 中 λ=3 不是特征根，故特解设为 e^(3x)(ax²+bx+c)，选 C。",
    "options": [
      "x²e^(3x)(ax+b)",
      "xe^(3x)(ax²+bx+c)",
      "e^(3x)(ax²+bx+c)",
      "x²e^(3x)(ax²+bx+c)"
    ],
    "id": "q326"
  },
  {
    "no": 328,
    "chapter": 4,
    "kp": "k18",
    "type": "choice",
    "difficulty": 2,
    "stem": "已知二阶微分方程 y″+2y′+2y=e^(−x)sinx，则其特解可设为（ ）",
    "answer": "C",
    "analysis": "特征方程 r²+2r+2=0 的根为 r=−1±i，而 λ=−1+i 恰为单根，故特解需乘 x：y*=xe^(−x)(acosx+bsinx)，选 C。",
    "options": [
      "e^(−x)(acosx+bsinx)",
      "ae^(−x)cosx+bxe^(−x)sinx",
      "xe^(−x)(acosx+bsinx)",
      "axe^(−x)cosx+be^(−x)sinx"
    ],
    "id": "q327"
  },
  {
    "no": 329,
    "chapter": 4,
    "kp": "k18",
    "type": "choice",
    "difficulty": 2,
    "stem": "设 y₁、y₂、y₃ 是微分方程 y″+py′+qy=f(x) 的线性无关解，则方程通解为（ ）",
    "answer": "B",
    "analysis": "非齐次方程任意两解之差是对应齐次方程的解。y₁−y₃ 与 y₂−y₃ 线性无关，构成齐次方程基础解系。通解为 y₃+c₁(y₁−y₃)+c₂(y₂−y₃)=c₁y₁+c₂y₂+(1−c₁−c₂)y₃，选 B。",
    "options": [
      "c₁y₁+c₂y₂+c₃y₃",
      "c₁y₁+c₂y₂+(1−c₁−c₂)y₃",
      "c₁y₁+c₂y₂−(c₁+c₂)y₃",
      "c₁y₁+c₂y₂−(1−c₁−c₂)y₃"
    ],
    "id": "q328"
  },
  {
    "no": 330,
    "chapter": 4,
    "kp": "k18",
    "type": "fill",
    "difficulty": 1,
    "stem": "微分方程 y″+2y′+4y=0 的通解为______",
    "answer": "y=e^(−x)[C₁cos(√3x)+C₂sin(√3x)]",
    "analysis": "特征方程 r²+2r+4=0，根 r=−1±√3i，故通解 y=e^(−x)[C₁cos(√3x)+C₂sin(√3x)]。",
    "id": "q329"
  },
  {
    "no": 331,
    "chapter": 4,
    "kp": "k18",
    "type": "fill",
    "difficulty": 1,
    "stem": "微分方程 4y″−12y′+9y=0 的通解为______",
    "answer": "y=(C₁+C₂x)e^(3x/2)",
    "analysis": "特征方程 4r²−12r+9=0，即 (2r−3)²=0，得二重根 r=3/2，故通解 y=(C₁+C₂x)e^(3x/2)。",
    "id": "q330"
  },
  {
    "no": 332,
    "chapter": 4,
    "kp": "k18",
    "type": "fill",
    "difficulty": 1,
    "stem": "微分方程 3y″−4y′+y=0 的通解为______",
    "answer": "y=C₁e^x+C₂e^(x/3)",
    "analysis": "特征方程 3r²−4r+1=0，根 r=1 与 r=1/3，故通解 y=C₁e^x+C₂e^(x/3)。",
    "id": "q331"
  },
  {
    "no": 333,
    "chapter": 4,
    "kp": "k18",
    "type": "fill",
    "difficulty": 2,
    "stem": "设二阶常系数非齐次线性微分方程的三个特解为 y₁=x，y₂=x+sinx，y₃=x+cosx，则该微分方程的通解为______",
    "answer": "y=x+C₁sinx+C₂cosx",
    "analysis": "y₂−y₁=sinx，y₃−y₁=cosx 是对应齐次方程的两个线性无关解，构成基础解系；y₁=x 是非齐次方程的一个特解。故通解为 y=x+C₁sinx+C₂cosx。",
    "id": "q332"
  },
  {
    "no": 334,
    "chapter": 4,
    "kp": "k17",
    "type": "fill",
    "difficulty": 1,
    "stem": "微分方程 y′+ycosx=0 满足 y(0)=2 的特解为______",
    "answer": "y=2e^(−sinx)",
    "analysis": "分离变量 dy/y=−cosx dx，积分得 ln|y|=−sinx+C，即 y=Ce^(−sinx)。由 y(0)=2 得 C=2，故 y=2e^(−sinx)。",
    "id": "q333"
  },
  {
    "no": 335,
    "chapter": 4,
    "kp": "k18",
    "type": "fill",
    "difficulty": 1,
    "stem": "微分方程 y″−2y′+y=0 的通解为______",
    "answer": "y=(C₁+C₂x)e^x",
    "analysis": "特征方程 r²−2r+1=0 有二重根 r=1，故通解 y=(C₁+C₂x)e^x。",
    "id": "q334"
  },
  {
    "no": 336,
    "chapter": 4,
    "kp": "k18",
    "type": "fill",
    "difficulty": 2,
    "stem": "y″+2y′+y=3xe^(−x) 的特解形式可设为 y*=______",
    "answer": "x²(ax+b)e^(−x)（即 (ax³+bx²)e^(−x)）",
    "analysis": "特征方程 (r+1)²=0 有二重根 r=−1，λ=−1 是二重特征根，非齐次项为一次多项式乘 e^(−x)，故特解设为 x²(ax+b)e^(−x)。",
    "id": "q335"
  },
  {
    "no": 337,
    "chapter": 4,
    "kp": "k18",
    "type": "fill",
    "difficulty": 2,
    "stem": "已知微分方程 x″−2x′+3x=e^(−t)cost，则特解形式可设为 x*=______",
    "answer": "e^(−t)(Acost+Bsint)",
    "analysis": "特征方程 r²−2r+3=0 的根为 r=1±√2i，而 λ=−1±i 不是特征根，故特解设为 e^(−t)(Acost+Bsint)。",
    "id": "q336"
  },
  {
    "no": 338,
    "chapter": 4,
    "kp": "k18",
    "type": "fill",
    "difficulty": 2,
    "stem": "微分方程 y″+y=x²+1+sinx 的特解形式可设为 y*=______",
    "answer": "ax²+bx+c+x(Acosx+Bsinx)",
    "analysis": "对 x²+1 部分设多项式 ax²+bx+c（λ=0 不是特征根）；对 sinx 部分，因 λ=i 是特征方程 r²+1=0 的单根，需设 x(Acosx+Bsinx)。故 y*=ax²+bx+c+x(Acosx+Bsinx)。",
    "id": "q337"
  },
  {
    "no": 339,
    "chapter": 4,
    "kp": "k17",
    "type": "fill",
    "difficulty": 2,
    "stem": "微分方程 y′+ytanx=cosx 的通解为______",
    "answer": "y=(x+C)cosx",
    "analysis": "积分因子 μ=e^(∫tanx dx)=secx。方程乘 secx 得 (y·secx)′=1，积分得 ysecx=x+C，故 y=(x+C)cosx。",
    "id": "q338"
  },
  {
    "no": 340,
    "chapter": 4,
    "kp": "k18",
    "type": "fill",
    "difficulty": 2,
    "stem": "微分方程 y″−y=e^x+1 的特解形式为______",
    "answer": "Axe^x+B",
    "analysis": "特征方程 r²−1=0 的根为 r=±1。对 e^x，λ=1 是单根，设 Axe^x；对常数 1，λ=0 不是根，设 B。故特解形式为 Axe^x+B。",
    "id": "q339"
  },
  {
    "no": 341,
    "chapter": 4,
    "kp": "k18",
    "type": "fill",
    "difficulty": 2,
    "stem": "微分方程 y″−2y′+2y=e^x 的通解为______",
    "answer": "y=e^x(C₁cosx+C₂sinx+1)",
    "analysis": "特征方程 r²−2r+2=0 的根为 r=1±i，齐次通解 e^x(C₁cosx+C₂sinx)。λ=1 不是特征根，设特解 Ae^x，代入得 A=1。故通解 y=e^x(C₁cosx+C₂sinx)+e^x=e^x(C₁cosx+C₂sinx+1)。",
    "id": "q340"
  },
  {
    "no": 342,
    "chapter": 4,
    "kp": "k17",
    "type": "solve",
    "difficulty": 2,
    "stem": "求 y′=y/x+tan(y/x) 的通解",
    "answer": "sin(y/x)=Cx",
    "analysis": "令 u=y/x，则 y′=u+xu′。代入得 u+xu′=u+tanu，即 x·du/dx=tanu。分离变量：cotu du=dx/x，积分得 ln|sinu|=ln|x|+C，即 sin(y/x)=Cx。",
    "id": "q341"
  },
  {
    "no": 343,
    "chapter": 4,
    "kp": "k18",
    "type": "solve",
    "difficulty": 2,
    "stem": "求以 y=(c₁+c₂x+x²)e^(−2x) 为通解的二阶微分方程",
    "answer": "y″+4y′+4y=2e^(−2x)",
    "analysis": "令 z=(c₁+c₂x+x²)，则 y=ze^(−2x)，z″=2。计算 y″+4y′+4y=(z″−4z′+4z+4z′−8z+4z)e^(−2x)=z″e^(−2x)=2e^(−2x)。故所求方程为 y″+4y′+4y=2e^(−2x)。",
    "id": "q342"
  },
  {
    "no": 344,
    "chapter": 4,
    "kp": "k17",
    "type": "solve",
    "difficulty": 2,
    "stem": "求微分方程 dy/dx+e^(y²+3x)/y=0 的通解",
    "answer": "3e^(−y²)−2e^(3x)=C",
    "analysis": "方程改写为 y·dy/dx=−e^(y²+3x)。分离变量：y·e^(−y²)dy=−e^(3x)dx。积分：−(1/2)e^(−y²)=−(1/3)e^(3x)+C，整理得 3e^(−y²)−2e^(3x)=C。",
    "id": "q343"
  },
  {
    "no": 345,
    "chapter": 4,
    "kp": "k17",
    "type": "solve",
    "difficulty": 1,
    "stem": "求微分方程 dy/dx=ylny 的通解",
    "answer": "y=e^(Ce^x)",
    "analysis": "分离变量 dy/(ylny)=dx，积分得 ln|lny|=x+C，故 lny=Ce^x（C 为任意常数），即 y=e^(Ce^x)。",
    "id": "q344"
  },
  {
    "no": 346,
    "chapter": 4,
    "kp": "k17",
    "type": "solve",
    "difficulty": 2,
    "stem": "求微分方程 x²y′+xy=y²，满足初始条件 y|_{x=1}=1 的特解",
    "answer": "y=2x/(1+x²)",
    "analysis": "方程除以 y²x² 得 −x²·d(1/y)/dx+x·(1/y)=1。令 u=1/y，则 u′−u/x=−1/x²。积分因子 1/x：(u/x)′=−1/x³，积分得 u/x=1/(2x²)+C，即 u=1/(2x)+Cx。由 y(1)=1 得 C=1/2，故 1/y=(1+x²)/(2x)，y=2x/(1+x²)。",
    "id": "q345"
  },
  {
    "no": 347,
    "chapter": 4,
    "kp": "k17",
    "type": "solve",
    "difficulty": 2,
    "stem": "求微分方程 (x+2y)dx−xdy=0 的通解",
    "answer": "y=Cx²−x",
    "analysis": "化为 y′=1+2y/x，即 y′−(2/x)y=1。积分因子 x^(−2)：(y/x²)′=1/x²，积分得 y/x²=−1/x+C，故 y=Cx²−x。",
    "id": "q346"
  },
  {
    "no": 348,
    "chapter": 4,
    "kp": "k17",
    "type": "solve",
    "difficulty": 3,
    "stem": "求微分方程 dy/dx=y/(2x−y²) 的通解",
    "answer": "x=y²(C−ln|y|)",
    "analysis": "取倒数视 x 为 y 的函数：dx/dy=(2x−y²)/y=(2/y)x−y，即 dx/dy−(2/y)x=−y。积分因子 y^(−2)：(x/y²)′=−1/y，积分得 x/y²=−ln|y|+C，故 x=y²(C−ln|y|)。",
    "id": "q347"
  },
  {
    "no": 349,
    "chapter": 4,
    "kp": "k17",
    "type": "solve",
    "difficulty": 3,
    "stem": "求微分方程 dy/dx=1/(2x+y²) 的通解",
    "answer": "x=Ce^(2y)−(1/2)y²−(1/2)y−1/4",
    "analysis": "取倒数：dx/dy=2x+y²，即 dx/dy−2x=y²。积分因子 e^(−2y)：(xe^(−2y))′=y²e^(−2y)。积分得 xe^(−2y)=−(y²/2+y/2+1/4)e^(−2y)+C，故 x=Ce^(2y)−y²/2−y/2−1/4。",
    "id": "q348"
  },
  {
    "no": 350,
    "chapter": 4,
    "kp": "k17",
    "type": "solve",
    "difficulty": 2,
    "stem": "求微分方程 (x+y)dy=dx 的通解",
    "answer": "x=Ce^y−y−1",
    "analysis": "化为 dx/dy=x+y，即 dx/dy−x=y。积分因子 e^(−y)：(xe^(−y))′=ye^(−y)，积分得 xe^(−y)=−(y+1)e^(−y)+C，故 x=Ce^y−y−1。",
    "id": "q349"
  },
  {
    "no": 351,
    "chapter": 4,
    "kp": "k17",
    "type": "solve",
    "difficulty": 3,
    "stem": "求微分方程 y′=1/(xcosy+sin2y) 的通解",
    "answer": "x=Ce^(siny)−2siny−2",
    "analysis": "取倒数：dx/dy=xcosy+sin2y=xcosy+2sinycosy，即 dx/dy−(cosy)x=sin2y。积分因子 e^(−siny)：(xe^(−siny))′=2sinycosy·e^(−siny)。令 u=siny 积分得 xe^(−siny)=−2(siny+1)e^(−siny)+C，故 x=Ce^(siny)−2siny−2。",
    "id": "q350"
  },
  {
    "no": 352,
    "chapter": 4,
    "kp": "k17",
    "type": "solve",
    "difficulty": 2,
    "stem": "求微分方程 xy′+2y=xlnx 满足 y(1)=−1/9 的解",
    "answer": "y=(x/3)lnx−x/9",
    "analysis": "除以 x：y′+(2/x)y=lnx。积分因子 x²：(x²y)′=x²lnx，积分得 x²y=(x³/3)lnx−x³/9+C。由 y(1)=−1/9 得 −1/9=−1/9+C，C=0。故 y=(x/3)lnx−x/9。",
    "id": "q351"
  },
  {
    "no": 353,
    "chapter": 4,
    "kp": "k17",
    "type": "solve",
    "difficulty": 2,
    "stem": "求微分方程 y′=e^(2x−y) 满足 y|_{x=0}=0 的解",
    "answer": "y=ln[(e^(2x)+1)/2]",
    "analysis": "分离变量：e^y dy=e^(2x)dx，积分得 e^y=(1/2)e^(2x)+C。由 y(0)=0 得 1=1/2+C，C=1/2。故 e^y=(e^(2x)+1)/2，y=ln[(e^(2x)+1)/2]。",
    "id": "q352"
  },
  {
    "no": 354,
    "chapter": 4,
    "kp": "k17",
    "type": "solve",
    "difficulty": 2,
    "stem": "求微分方程 yy′+e^(2x+y²)=0 满足 y(0)=√(ln2) 的解",
    "answer": "y²=−ln(e^(2x)−1/2)",
    "analysis": "分离变量：y·e^(−y²)dy=−e^(2x)dx，积分得 −(1/2)e^(−y²)=−(1/2)e^(2x)+C，即 e^(−y²)=e^(2x)+C₁。由 y(0)²=ln2 得 1/2=1+C₁，C₁=−1/2。故 e^(−y²)=e^(2x)−1/2，y²=−ln(e^(2x)−1/2)。",
    "id": "q353"
  },
  {
    "no": 355,
    "chapter": 4,
    "kp": "k17",
    "type": "solve",
    "difficulty": 2,
    "stem": "求微分方程 dy/dx+(1/x)y=sinx/x 的通解",
    "answer": "y=(C−cosx)/x",
    "analysis": "积分因子 μ=e^(∫dx/x)=x。方程乘 x 得 (xy)′=sinx，积分得 xy=−cosx+C，故 y=(C−cosx)/x。",
    "id": "q354"
  },
  {
    "no": 356,
    "chapter": 4,
    "kp": "k16",
    "type": "solve",
    "difficulty": 2,
    "stem": "求 y″=x 的经过 (0,1) 且在该点与直线 y=(1/2)x+1 相切的曲线",
    "answer": "y=x³/6+x/2+1",
    "analysis": "积分两次：y′=x²/2+C₁，y=x³/6+C₁x+C₂。由过 (0,1) 得 C₂=1；在该点与 y=(1/2)x+1 相切，斜率相等得 y′(0)=C₁=1/2。故曲线为 y=x³/6+x/2+1。",
    "id": "q355"
  },
  {
    "no": 357,
    "chapter": 4,
    "kp": "k18",
    "type": "solve",
    "difficulty": 1,
    "stem": "求微分方程 y″−2y′+5y=0 的通解",
    "answer": "y=e^x(C₁cos2x+C₂sin2x)",
    "analysis": "特征方程 r²−2r+5=0 的根为 r=1±2i，故通解 y=e^x(C₁cos2x+C₂sin2x)。",
    "id": "q356"
  },
  {
    "no": 358,
    "chapter": 4,
    "kp": "k18",
    "type": "solve",
    "difficulty": 1,
    "stem": "求微分方程 y″+2y′+y=0 的通解",
    "answer": "y=(C₁+C₂x)e^(−x)",
    "analysis": "特征方程 r²+2r+1=0 有二重根 r=−1，故通解 y=(C₁+C₂x)e^(−x)。",
    "id": "q357"
  },
  {
    "no": 359,
    "chapter": 4,
    "kp": "k18",
    "type": "solve",
    "difficulty": 2,
    "stem": "求微分方程 d²y/dx²+dy/dx=e^x 的通解",
    "answer": "y=C₁+C₂e^(−x)+(1/2)e^x",
    "analysis": "特征方程 r²+r=0 的根为 0、−1。λ=1 不是特征根，设特解 Ae^x，代入得 2A=1，A=1/2。故通解 y=C₁+C₂e^(−x)+(1/2)e^x。",
    "id": "q358"
  },
  {
    "no": 360,
    "chapter": 4,
    "kp": "k18",
    "type": "solve",
    "difficulty": 2,
    "stem": "求微分方程 d²y/dx²−2dy/dx+y=x 的通解",
    "answer": "y=(C₁+C₂x)e^x+x+2",
    "analysis": "特征方程 (r−1)²=0，齐次通解 (C₁+C₂x)e^x。设特解 y*=ax+b，代入得 −2a+(ax+b)=x，故 a=1，b=2。通解 y=(C₁+C₂x)e^x+x+2。",
    "id": "q359"
  },
  {
    "no": 361,
    "chapter": 4,
    "kp": "k18",
    "type": "solve",
    "difficulty": 3,
    "stem": "求微分方程 y″+y=xcos2x 的通解",
    "answer": "y=C₁cosx+C₂sinx−(x/3)cos2x+(4/9)sin2x",
    "analysis": "齐次通解 C₁cosx+C₂sinx。设特解 y*=(ax+b)cos2x+(cx+d)sin2x，代入 y″+y=xcos2x 比较系数：4c−3b=0，−3a=1，−3c=0，−4a−3d=0，解得 a=−1/3，b=0，c=0，d=4/9。故 y*= −(x/3)cos2x+(4/9)sin2x，通解为齐次通解加 y*。",
    "id": "q360"
  },
  {
    "no": 362,
    "chapter": 4,
    "kp": "k17",
    "type": "solve",
    "difficulty": 2,
    "stem": "一曲线过原点，在 (x,y) 处切线斜率 2x+y，求该曲线方程",
    "answer": "y=2e^x−2x−2",
    "analysis": "由题意 y′=2x+y，即 y′−y=2x。积分因子 e^(−x)：(ye^(−x))′=2xe^(−x)，积分得 ye^(−x)=−2(x+1)e^(−x)+C，即 y=−2x−2+Ce^x。由过原点 y(0)=0 得 C=2，故 y=2e^x−2x−2。",
    "id": "q361"
  },
  {
    "no": 363,
    "chapter": 4,
    "kp": "k17",
    "type": "solve",
    "difficulty": 3,
    "stem": "设可导函数 φ(x) 满足方程 φ(x)cosx+2∫₀ˣ φ(t)sintdt=x+1，求 φ(x)",
    "answer": "φ(x)=sinx+cosx",
    "analysis": "两边求导：φ′cosx−φsinx+2φsinx=1，即 φ′cosx+φsinx=1。除以 cos²x 得 (φ/cosx)′=sec²x，积分得 φ/cosx=tanx+C，即 φ=sinx+Ccosx。令原方程 x=0 得 φ(0)=1，故 C=1，φ(x)=sinx+cosx。",
    "id": "q362"
  },
  {
    "no": 364,
    "chapter": 4,
    "kp": "k18",
    "type": "solve",
    "difficulty": 2,
    "stem": "求微分方程 y″−4y′+13y=0，y|_{x=0}=2，y′|_{x=0}=3 的特解",
    "answer": "y=e^(2x)(2cos3x−(1/3)sin3x)",
    "analysis": "特征方程 r²−4r+13=0 的根为 r=2±3i，通解 y=e^(2x)(C₁cos3x+C₂sin3x)。由 y(0)=2 得 C₁=2；y′(0)=2C₁+3C₂=3，得 C₂=−1/3。故特解 y=e^(2x)(2cos3x−(1/3)sin3x)。",
    "id": "q363"
  },
  {
    "no": 365,
    "chapter": 4,
    "kp": "k18",
    "type": "solve",
    "difficulty": 1,
    "stem": "求微分方程 y″+25y=0，y|_{x=0}=2，y′|_{x=0}=5 的特解",
    "answer": "y=2cos5x+sin5x",
    "analysis": "特征方程 r²+25=0 的根为 r=±5i，通解 y=C₁cos5x+C₂sin5x。由 y(0)=2 得 C₁=2；y′(0)=5C₂=5 得 C₂=1。故 y=2cos5x+sin5x。",
    "id": "q364"
  },
  {
    "no": 366,
    "chapter": 4,
    "kp": "k18",
    "type": "solve",
    "difficulty": 2,
    "stem": "求微分方程 y″−3y′+2y=cos2x 的通解",
    "answer": "y=C₁e^x+C₂e^(2x)−(1/20)cos2x−(3/20)sin2x",
    "analysis": "特征方程 r²−3r+2=0 的根为 1、2，齐次通解 C₁e^x+C₂e^(2x)。设特解 Acos2x+Bsin2x，代入得 −2A−6B=1，6A−2B=0，解得 A=−1/20，B=−3/20。故通解如上。",
    "id": "q365"
  },
  {
    "no": 367,
    "chapter": 4,
    "kp": "k18",
    "type": "solve",
    "difficulty": 2,
    "stem": "求微分方程 y″+3y′+2y=3xe^(−x) 的通解",
    "answer": "y=C₁e^(−x)+C₂e^(−2x)+(3/2)(x²−x)e^(−x)",
    "analysis": "特征方程 r²+3r+2=0 的根为 −1、−2。λ=−1 是单根，设 y*=x(ax+b)e^(−x)，代入化简得 P″+P′=2ax+a+b=3x，故 a=3/2，b=−3/2。通解 y=C₁e^(−x)+C₂e^(−2x)+(3/2)(x²−x)e^(−x)。",
    "id": "q366"
  },
  {
    "no": 368,
    "chapter": 4,
    "kp": "k18",
    "type": "solve",
    "difficulty": 2,
    "stem": "求微分方程 y″+y=x+cosx 的通解",
    "answer": "y=C₁cosx+C₂sinx+x+(x/2)sinx",
    "analysis": "齐次通解 C₁cosx+C₂sinx。对 x 特解取 x；对 cosx，因 λ=i 是单根，特解取 (x/2)sinx（验证：((x/2)sinx)″+(x/2)sinx=cosx）。故通解 y=C₁cosx+C₂sinx+x+(x/2)sinx。",
    "id": "q367"
  },
  {
    "no": 369,
    "chapter": 4,
    "kp": "k17",
    "type": "solve",
    "difficulty": 3,
    "stem": "设连续函数 f(x) 满足 f(x)=e^x+∫₀ˣ (t−x)f(t)dt，求 f(x)",
    "answer": "f(x)=(1/2)(e^x+cosx+sinx)",
    "analysis": "求导：f′(x)=e^x+xf(x)−∫₀ˣf(t)dt−xf(x)=e^x−∫₀ˣf(t)dt；再求导：f″(x)=e^x−f(x)，即 f″+f=e^x。且 f(0)=1，f′(0)=1。通解 f=C₁cosx+C₂sinx+(1/2)e^x，代入初值得 C₁=1/2，C₂=1/2。故 f(x)=(1/2)(e^x+cosx+sinx)。",
    "id": "q368"
  },
  {
    "no": 370,
    "chapter": 4,
    "kp": "k17",
    "type": "solve",
    "difficulty": 2,
    "stem": "设函数 f(x) 可导，且满足方程 ∫₀ˣ tf′(t)dt=x²+1+f(x)，求 f(x)",
    "answer": "f(x)=2x+2ln|x−1|−1",
    "analysis": "令 x=0 得 0=1+f(0)，f(0)=−1。两边求导：xf′(x)=2x+f′(x)，即 (x−1)f′(x)=2x，f′(x)=2x/(x−1)=2+2/(x−1)。积分得 f(x)=2x+2ln|x−1|+C，由 f(0)=−1 得 C=−1。故 f(x)=2x+2ln|x−1|−1。",
    "id": "q369"
  },
  {
    "no": 371,
    "chapter": 4,
    "kp": "k17",
    "type": "solve",
    "difficulty": 3,
    "stem": "设 L 是一条平面曲线，其上任意一点 P(x,y)(x>0) 到坐标原点的距离恒等于该点处的切线在 y 轴上的截距，且 L 经过点 (1/2,0)，试求曲线 L 的方程",
    "answer": "y=1/4−x² (x>0)",
    "analysis": "切线在 y 轴截距为 y−xy′，故 y−xy′=√(x²+y²)。令 y=xu，则 y−xy′=−x²u′，√(x²+y²)=x√(1+u²)，得 −x·du/dx=√(1+u²)，即 du/√(1+u²)=−dx/x，积分得 ln(u+√(1+u²))=−lnx+lnC，即 u+√(1+u²)=C/x。由点 (1/2,0)：u=0，x=1/2，得 C=1/2。于是 u=(1/(2x)−2x)/2=1/(4x)−x，故 y=xu=1/4−x²。",
    "id": "q370"
  },
  {
    "no": 372,
    "chapter": 4,
    "kp": "k17",
    "type": "solve",
    "difficulty": 3,
    "stem": "连续曲线 L 过点 M(1,0)，其上任意点 P(x,y)(x≠0) 处的切线斜率与直线 OP 的斜率之差等于 ax(a>0)。（1）求 L 的方程；（2）当 L 与直线 y=ax 所围成平面图形的面积为 8/3 时，确定 a 的值",
    "answer": "(1) y=ax²−ax；(2) a=2",
    "analysis": "(1) 由题意 y′−y/x=ax，积分因子 1/x（取 x>0）：(y/x)′=a，积分得 y/x=ax+C，即 y=ax²+Cx。过 (1,0) 得 C=−a，故 y=ax²−ax。(2) 联立 y=ax²−ax 与 y=ax 得交点 x=0 与 x=2。面积 S=∫₀²[ax−(ax²−ax)]dx=∫₀²(2ax−ax²)dx=a[x²−x³/3]₀²=4a/3。令 4a/3=8/3 得 a=2。",
    "id": "q371"
  },
  {
    "no": 373,
    "chapter": 4,
    "kp": "k18",
    "type": "solve",
    "difficulty": 3,
    "stem": "二阶常系数线性微分方程 y″+ay′+by=ce^x 的一个特解为 y=e^(2x)+(1+x)e^x，试确定 a、b、c，并求方程的通解",
    "answer": "a=−3，b=2，c=−1；通解 y=C₁e^x+C₂e^(2x)+xe^x",
    "analysis": "因 e^(2x) 出现在特解中且对应方程右端仅为 ce^x，故 e^(2x) 必为齐次解：4+2a+b=0。又 (1+x)e^x 中 e^x 亦为齐次解，故 1+a+b=0。联立得 a=−3，b=2。计算 L[xe^x]=[(1+a+b)x+(2+a)]e^x=−e^x，故 c=−1。齐次方程 r²−3r+2=0 的根为 1、2，通解为 C₁e^x+C₂e^(2x)+xe^x。",
    "id": "q372"
  },
  {
    "no": 374,
    "chapter": 4,
    "kp": "k18",
    "type": "solve",
    "difficulty": 3,
    "stem": "已知函数 f(x) 满足方程 f″(x)+f′(x)−2f(x)=0，且 f′(x)+f(x)=2e^x。（1）求表达式 f(x)；（2）求曲线 y=f(x²)∫₀ˣ f(−t²)dt 的拐点",
    "answer": "(1) f(x)=e^x；(2) 拐点为 (0,0)",
    "analysis": "(1) 由 f′+f=2e^x 得 (e^xf)′=2e^(2x)，故 f=e^x+Ce^(−x)。代入 f″+f′−2f=−2Ce^(−x)=0 得 C=0，即 f(x)=e^x。(2) y=e^(x²)∫₀ˣe^(−t²)dt。求导：y′=2xe^(x²)∫₀ˣe^(−t²)dt+1，y″=2(1+2x²)e^(x²)∫₀ˣe^(−t²)dt+2x。当 x=0 时 y″=0；x>0 时 y″>0，x<0 时 y″<0，故 x=0 为拐点横坐标，此时 y(0)=0，拐点为 (0,0)。",
    "id": "q373"
  },
  {
    "no": 375,
    "chapter": 5,
    "kp": "k21",
    "type": "choice",
    "difficulty": 2,
    "stem": "设 uₙ = (-1)ⁿ ln(1 + 1/√n)，则级数（ ）",
    "answer": "C",
    "analysis": "ln(1+1/√n) ~ 1/√n，为正且单调趋于0，由莱布尼茨判别法，交错级数 Σuₙ 收敛。又 uₙ² = ln²(1+1/√n) ~ 1/n，与调和级数同阶，故 Σuₙ² 发散。选C。",
    "options": [
      "Σuₙ 与 Σuₙ² 都收敛",
      "Σuₙ 与 Σuₙ² 都发散",
      "Σuₙ 收敛而 Σuₙ² 发散",
      "Σuₙ 发散而 Σuₙ² 收敛"
    ],
    "id": "q374"
  },
  {
    "no": 376,
    "chapter": 5,
    "kp": "k20",
    "type": "choice",
    "difficulty": 2,
    "stem": "设 a 为非零常数，则数项级数 Σ(n+a)/n²（n从1到∞）（ ）",
    "answer": "C",
    "analysis": "(n+a)/n² = 1/n + a/n²。Σ1/n 发散（调和级数），Σa/n² 收敛，故原级数发散，且对任意非零 a 都发散。选C。",
    "options": [
      "条件收敛",
      "绝对收敛",
      "发散",
      "敛散性与 a 有关"
    ],
    "id": "q375"
  },
  {
    "no": 377,
    "chapter": 5,
    "kp": "k21",
    "type": "choice",
    "difficulty": 3,
    "stem": "若正项级数 Σaₙ 收敛，则级数 Σ(-1)ⁿ·ⁿ√aₙ/n（ ）",
    "answer": "D",
    "analysis": "三种情形均可能出现：取 aₙ=0.9ⁿ(n为偶)、0.1ⁿ(n为奇)，Σaₙ 收敛，但 ⁿ√aₙ = 0.9(偶)、0.1(奇)，配对项 ≈ 0.9/(2k) − 0.1/(2k−1) ~ 0.4/k，级数发散；取 aₙ=1/n²，ⁿ√aₙ → 1，级数条件收敛；取 aₙ=1/n!，ⁿ√aₙ ~ e/n，级数绝对收敛。故敛散性不确定，选D。",
    "options": [
      "发散",
      "条件收敛",
      "绝对收敛",
      "敛散性不确定"
    ],
    "id": "q376"
  },
  {
    "no": 378,
    "chapter": 5,
    "kp": "k21",
    "type": "choice",
    "difficulty": 2,
    "stem": "级数 Σ(-1)ⁿ(1 − cos(a/n))（a > 0）（ ）",
    "answer": "C",
    "analysis": "1 − cos(a/n) ~ a²/(2n²) > 0，故 Σ|1 − cos(a/n)| 与 Σa²/(2n²) 同敛散，后者收敛，所以原级数绝对收敛，与 a 的具体正值无关。选C。",
    "options": [
      "发散",
      "条件收敛",
      "绝对收敛",
      "敛散性与 a 有关"
    ],
    "id": "q377"
  },
  {
    "no": 379,
    "chapter": 5,
    "kp": "k19",
    "type": "choice",
    "difficulty": 2,
    "stem": "设 α 为常数，则级数 Σ[sin(nα)/n² + 1/√n]（ ）",
    "answer": "B",
    "analysis": "Σsin(nα)/n² 绝对收敛（|sin(nα)| ≤ 1，Σ1/n² 收敛）；Σ1/√n 为 p = 1/2 < 1 的 p 级数，发散。收敛级数加发散级数仍发散，且与 α 无关。选B。",
    "options": [
      "绝对收敛",
      "发散",
      "条件收敛",
      "敛散性与 α 有关"
    ],
    "id": "q378"
  },
  {
    "no": 380,
    "chapter": 5,
    "kp": "k19",
    "type": "choice",
    "difficulty": 2,
    "stem": "若级数 Σuₙ、Σvₙ 都发散，则（ ）",
    "answer": "C",
    "analysis": "Σuₙ 发散 ⇒ Σ|uₙ| 必发散（否则 Σuₙ 绝对收敛，矛盾）。于是 Σ(|uₙ|+|vₙ|) ≥ Σ|uₙ| 发散。其他选项可取反例，如 uₙ = 1/n、vₙ = −1/n + 1/n² 时 Σ(uₙ+vₙ) 收敛。选C。",
    "options": [
      "Σ(uₙ+vₙ) 发散",
      "Σuₙvₙ 发散",
      "Σ(|uₙ|+|vₙ|) 发散",
      "Σ(uₙ²+vₙ²) 发散"
    ],
    "id": "q379"
  },
  {
    "no": 381,
    "chapter": 5,
    "kp": "k22",
    "type": "choice",
    "difficulty": 2,
    "stem": "若幂级数 Σaₙ(x−1)ⁿ 在 x = −1 处条件收敛，则级数 Σaₙ（ ）",
    "answer": "B",
    "analysis": "x = −1 时 x−1 = −2，该点条件收敛说明收敛半径 R = 2（条件收敛只能发生在端点）。x = 2 时 x−1 = 1，|1| < 2 = R，在收敛区间内部，故 Σaₙ 绝对收敛。选B。",
    "options": [
      "条件收敛",
      "绝对收敛",
      "发散",
      "敛散性不能确定"
    ],
    "id": "q380"
  },
  {
    "no": 382,
    "chapter": 5,
    "kp": "k19",
    "type": "choice",
    "difficulty": 1,
    "stem": "若级数 Σuₙ（uₙ > 0）收敛，则下列级数收敛的是（ ）",
    "answer": "A",
    "analysis": "改变或去掉级数的前有限项不改变收敛性，故 Σuₙ₊₁₀₀ 收敛。B、C 的通项趋于 ±100 ≠ 0，发散；D 中 uₙ → 0 使 100/uₙ → ∞，发散。选A。",
    "options": [
      "Σuₙ₊₁₀₀",
      "Σ(uₙ+100)",
      "Σ(uₙ−100)",
      "Σ100/uₙ"
    ],
    "id": "q381"
  },
  {
    "no": 383,
    "chapter": 5,
    "kp": "k22",
    "type": "choice",
    "difficulty": 1,
    "stem": "幂级数 Σ(x−5)ⁿ/n 的收敛区间是（ ）",
    "answer": "C",
    "analysis": "令 t = x−5，Σtⁿ/n 的收敛半径 R = 1，收敛区间为 (−1,1)，故 −1 < x−5 < 1，即 4 < x < 6。选C。",
    "options": [
      "(−1, 1)",
      "(−6, −4)",
      "(4, 6)",
      "(3, 5)"
    ],
    "id": "q382"
  },
  {
    "no": 384,
    "chapter": 5,
    "kp": "k22",
    "type": "choice",
    "difficulty": 2,
    "stem": "若 Σaₙ(x−1)ⁿ 在 x = −2 处收敛，则此级数在 x = −1 处（ ）",
    "answer": "B",
    "analysis": "x = −2 到中心 1 的距离为 3，故收敛半径 R ≥ 3。x = −1 到中心的距离为 2 < 3 ≤ R，位于收敛区间内部，必绝对收敛。选B。",
    "options": [
      "条件收敛",
      "绝对收敛",
      "发散",
      "收敛性不确定"
    ],
    "id": "q383"
  },
  {
    "no": 385,
    "chapter": 5,
    "kp": "k19",
    "type": "choice",
    "difficulty": 1,
    "stem": "下列级数必收敛的是（ ）",
    "answer": "D",
    "analysis": "A 的通项 → sin1 ≠ 0，B 为调和级数的常数倍，C 的通项 → 1/2 ≠ 0，均发散；D 为两个公比小于1的等比级数之和，必收敛。选D。",
    "options": [
      "Σsin(n/(n+1))",
      "Σ1/(3n)",
      "Σn/(2n+1)",
      "Σ(1/2ⁿ + 1/3ⁿ)"
    ],
    "id": "q384"
  },
  {
    "no": 386,
    "chapter": 5,
    "kp": "k21",
    "type": "choice",
    "difficulty": 2,
    "stem": "下列级数中发散的是（ ）",
    "answer": "D",
    "analysis": "A、B、C 都是交错级数，其通项绝对值趋于0且最终单调递减，故收敛；D 中 Σ(−1/n) = −Σ1/n 是发散的调和级数。选D。",
    "options": [
      "Σ(−1)ⁿ⁻¹/n",
      "Σ(−1)ⁿ⁻¹(1/n + 1/(n+1))",
      "Σ(−1)ⁿ⁻¹/√n",
      "Σ(−1/n)"
    ],
    "id": "q385"
  },
  {
    "no": 387,
    "chapter": 5,
    "kp": "k22",
    "type": "choice",
    "difficulty": 2,
    "stem": "幂级数 Σ(x+1)ⁿ/(n·2ⁿ) 的收敛域是（ ）",
    "answer": "A",
    "analysis": "令 t = x+1，需 |t/2| < 1 即 −3 < x < 1。t = −2（x = −3）时得 Σ(−1)ⁿ/n 收敛；t = 2（x = 1）时得 Σ1/n 发散。故收敛域为 [−3,1)。选A。",
    "options": [
      "[−3, 1)",
      "(−3, 1)",
      "(−3, 1]",
      "[−3, 1]"
    ],
    "id": "q386"
  },
  {
    "no": 388,
    "chapter": 5,
    "kp": "k21",
    "type": "choice",
    "difficulty": 1,
    "stem": "若级数 Σuₙ 条件收敛，则级数 Σ|uₙ| 必定（ ）",
    "answer": "B",
    "analysis": "条件收敛的定义即 Σuₙ 收敛但 Σ|uₙ| 发散，故 Σ|uₙ| 必定发散。选B。",
    "options": [
      "收敛",
      "发散",
      "绝对收敛",
      "可能收敛也可能发散"
    ],
    "id": "q387"
  },
  {
    "no": 389,
    "chapter": 5,
    "kp": "k21",
    "type": "choice",
    "difficulty": 2,
    "stem": "下列级数条件收敛的是（ ）",
    "answer": "D",
    "analysis": "A 为公比 2/3 的等比级数，绝对收敛；B 的通项绝对值 → 1/√2 ≠ 0，发散；C ~ 1/(√2·n^(3/2))，绝对收敛；D 为 Σ(−1)ⁿ⁻¹/n^(2/3)，绝对值级数 p = 2/3 < 1 发散，而交错级数收敛，故条件收敛。选D。",
    "options": [
      "Σ(−1)ⁿ⁻¹(2/3)ⁿ",
      "Σ(−1)ⁿ⁻¹·n/√(2n²+1)",
      "Σ(−1)ⁿ⁻¹·1/√(2n³+4)",
      "Σ(−1)ⁿ⁻¹·1/∛(n²)"
    ],
    "id": "q388"
  },
  {
    "no": 390,
    "chapter": 5,
    "kp": "k21",
    "type": "choice",
    "difficulty": 2,
    "stem": "下列级数中，条件收敛的是（ ）",
    "answer": "C",
    "analysis": "A ~ Σ1/n^(3/2)、B ~ Σ1/n³ 均绝对收敛；D 用比值判别法知绝对收敛；C 为 Σ(−1)ⁿ⁻¹/n^(1/2)，p = 1/2 ≤ 1 时绝对值级数发散、交错级数收敛，故条件收敛。选C。",
    "options": [
      "Σ(−1)ⁿ⁻¹/√(n³)",
      "Σ(−1)ⁿ/n³",
      "Σ(−1)ⁿ⁻¹/√n",
      "Σ(−1)ⁿ⁺¹·n/3ⁿ"
    ],
    "id": "q389"
  },
  {
    "no": 391,
    "chapter": 5,
    "kp": "k21",
    "type": "choice",
    "difficulty": 2,
    "stem": "级数 Σ(n从0到∞) cos(nπ)/√(n+1) 为（ ）",
    "answer": "B",
    "analysis": "cos(nπ) = (−1)ⁿ，级数为 Σ(−1)ⁿ/√(n+1)。1/√(n+1) 递减趋于0，交错级数收敛；但 Σ1/√(n+1) 为 p = 1/2 的级数，发散，故条件收敛。选B。",
    "options": [
      "绝对收敛",
      "条件收敛",
      "发散",
      "无法判断"
    ],
    "id": "q390"
  },
  {
    "no": 392,
    "chapter": 5,
    "kp": "k21",
    "type": "choice",
    "difficulty": 2,
    "stem": "对于级数 Σ(−1)ⁿ/nᵖ，下列说法正确的是（ ）",
    "answer": "D",
    "analysis": "p > 1 时 Σ1/nᵖ 收敛，原级数绝对收敛；0 < p ≤ 1 时条件收敛；p ≤ 0 时通项不趋于0而发散。A、B 未排除 p ≤ 0 的情形，C 错误，故只有 D 正确。",
    "options": [
      "当 p < 1 时，发散",
      "当 p < 1 时，条件收敛",
      "当 p > 1 时，条件收敛",
      "当 p > 1 时，绝对收敛"
    ],
    "id": "q391"
  },
  {
    "no": 393,
    "chapter": 5,
    "kp": "k20",
    "type": "choice",
    "difficulty": 3,
    "stem": "设 λ > 0，级数 Σaₙ² 收敛，则级数 Σ(−1)ⁿ|aₙ|/√(n²+λ) 是（ ）",
    "answer": "C",
    "analysis": "由柯西不等式，Σ|aₙ|/√(n²+λ) ≤ √(Σaₙ²) · √(Σ1/(n²+λ))，两个因子均收敛（后者与 Σ1/n² 同阶），故原级数绝对收敛，且与 λ > 0 无关。选C。",
    "options": [
      "发散",
      "条件收敛",
      "绝对收敛",
      "敛散性与 λ 有关"
    ],
    "id": "q392"
  },
  {
    "no": 394,
    "chapter": 5,
    "kp": "k22",
    "type": "choice",
    "difficulty": 1,
    "stem": "幂级数 Σ(n从0到∞) x²ⁿ/3ⁿ 的收敛区间为（ ）",
    "answer": "A",
    "analysis": "级数即 Σ(x²/3)ⁿ，等比级数收敛需 |x²/3| < 1，即 x² < 3，|x| < √3；端点 x = ±√3 时通项恒为1，发散。收敛区间 (−√3, √3)。选A。",
    "options": [
      "(−√3, √3)",
      "(−√3, 1)",
      "(1, √3)",
      "(0, √3)"
    ],
    "id": "q393"
  },
  {
    "no": 395,
    "chapter": 5,
    "kp": "k22",
    "type": "fill",
    "difficulty": 2,
    "stem": "级数 Σ(n从1到∞) (x−1)²ⁿ/(n·9ⁿ) 的收敛域为______",
    "answer": "(−2, 4)",
    "analysis": "令 t = (x−1)²/9 ≥ 0，Σtⁿ/n 在 −1 ≤ t < 1 收敛，故需 (x−1)²/9 < 1，即 |x−1| < 3，−2 < x < 4。端点 x = −2、4 时 t = 1，Σ1/n 发散。收敛域 (−2,4)。",
    "id": "q394"
  },
  {
    "no": 396,
    "chapter": 5,
    "kp": "k22",
    "type": "fill",
    "difficulty": 1,
    "stem": "幂级数 Σ(n从1到∞) (x−3)ⁿ/n² 的收敛域为______",
    "answer": "[2, 4]",
    "analysis": "收敛半径 R = 1，|x−3| < 1 即 2 < x < 4。端点 x = 2 时 Σ(−1)ⁿ/n² 收敛（绝对），x = 4 时 Σ1/n² 收敛，故收敛域 [2,4]。",
    "id": "q395"
  },
  {
    "no": 397,
    "chapter": 5,
    "kp": "k22",
    "type": "fill",
    "difficulty": 2,
    "stem": "幂级数 Σ(n从1到∞) xⁿ/√(n+1) 的收敛域为______",
    "answer": "[−1, 1)",
    "analysis": "R = 1。x = 1 时 Σ1/√(n+1)（p = 1/2）发散；x = −1 时 Σ(−1)ⁿ/√(n+1) 为交错级数，收敛。收敛域 [−1,1)。",
    "id": "q396"
  },
  {
    "no": 398,
    "chapter": 5,
    "kp": "k22",
    "type": "fill",
    "difficulty": 3,
    "stem": "幂级数 Σ(n从1到∞) n·x²ⁿ/(2ⁿ + (−3)ⁿ) 的收敛半径为______",
    "answer": "√3",
    "analysis": "系数绝对值 |n/(2ⁿ+(−3)ⁿ)| ~ n/3ⁿ，其 n 次根趋于 1/3。按根值判别法级数在 |x²/3| < 1 即 x² < 3 时收敛，故关于 x 的收敛半径 R = √3。",
    "id": "q397"
  },
  {
    "no": 399,
    "chapter": 5,
    "kp": "k22",
    "type": "fill",
    "difficulty": 1,
    "stem": "幂级数 Σ(n从1到∞) xⁿ/n! 的收敛域为______",
    "answer": "(−∞, +∞)",
    "analysis": "比值判别法：|aₙ₊₁/aₙ| = 1/(n+1) → 0 < 1，对任意实数 x 均绝对收敛，收敛域 (−∞,+∞)。",
    "id": "q398"
  },
  {
    "no": 400,
    "chapter": 5,
    "kp": "k22",
    "type": "fill",
    "difficulty": 2,
    "stem": "幂级数 Σ(n从1到∞) xⁿ⁻¹/(n·2ⁿ) 的收敛域为______",
    "answer": "[−2, 2)",
    "analysis": "R = 2。x = 2 时级数为 Σ1/(2n)，发散；x = −2 时级数为 Σ(−1)ⁿ⁻¹/(2n)，收敛。收敛域 [−2,2)。",
    "id": "q399"
  },
  {
    "no": 401,
    "chapter": 5,
    "kp": "k22",
    "type": "fill",
    "difficulty": 3,
    "stem": "幂级数 Σaₙ(x−1)²ⁿ 在 x = 2 处条件收敛，则其收敛域为______",
    "answer": "[0, 2]",
    "analysis": "x = 2 时 (x−1)² = 1，Σaₙ 条件收敛，说明以 y = (x−1)² 为变量的级数收敛半径 R = 1，y = 1 为收敛端点。故 (x−1)² < 1 即 0 < x < 2 时绝对收敛；x = 0、2 对应 y = 1，Σaₙ 收敛。收敛域 [0,2]。",
    "id": "q400"
  },
  {
    "no": 402,
    "chapter": 5,
    "kp": "k22",
    "type": "fill",
    "difficulty": 1,
    "stem": "幂级数 Σ(n从1到∞) (x−3)ⁿ/(2ⁿ·n) 的收敛区间为______",
    "answer": "(1, 5)",
    "analysis": "R = 2，|x−3| < 2 得 1 < x < 5，故收敛区间为开区间 (1,5)。（若求收敛域：x = 1 处 Σ(−1)ⁿ/n 收敛，x = 5 处 Σ1/n 发散，收敛域为 [1,5)。）",
    "id": "q401"
  },
  {
    "no": 403,
    "chapter": 5,
    "kp": "k22",
    "type": "fill",
    "difficulty": 2,
    "stem": "幂级数 Σ(n从1到∞) (3x−2)ⁿ/(2n+1) 的收敛半径为______",
    "answer": "1/3",
    "analysis": "令 u = 3x−2，Σuⁿ/(2n+1) 关于 u 的收敛半径为1，故 |3x−2| < 1，即 1/3 < x < 1，关于 x 的收敛半径 R = 1/3。",
    "id": "q402"
  },
  {
    "no": 404,
    "chapter": 5,
    "kp": "k22",
    "type": "fill",
    "difficulty": 2,
    "stem": "幂级数 Σ(n从1到∞) (−1)ⁿ(x−3)ⁿ/(n·3ⁿ) 的收敛域为______",
    "answer": "(0, 6]",
    "analysis": "R = 3，|x−3| < 3 即 0 < x < 6。x = 0 时级数化为 Σ1/n，发散；x = 6 时化为 Σ(−1)ⁿ/n，收敛。收敛域 (0,6]。",
    "id": "q403"
  },
  {
    "no": 405,
    "chapter": 5,
    "kp": "k22",
    "type": "fill",
    "difficulty": 2,
    "stem": "幂级数 Σ(n从1到∞) (x−2)²ⁿ/(n·4ⁿ) 的收敛域为______",
    "answer": "(0, 4)",
    "analysis": "令 t = (x−2)²/4 ≥ 0，需 t < 1 即 (x−2)² < 4，得 0 < x < 4。端点 x = 0、4 时 t = 1，Σ1/n 发散。收敛域 (0,4)。",
    "id": "q404"
  },
  {
    "no": 406,
    "chapter": 5,
    "kp": "k19",
    "type": "fill",
    "difficulty": 1,
    "stem": "若级数 Σ(uₙ+2) 收敛，则 lim(n→∞) uₙ = ______",
    "answer": "−2",
    "analysis": "级数收敛的必要条件是通项趋于0：uₙ+2 → 0，故 uₙ → −2。",
    "id": "q405"
  },
  {
    "no": 407,
    "chapter": 5,
    "kp": "k19",
    "type": "fill",
    "difficulty": 1,
    "stem": "级数 Σ(n从1到∞) (1/2)ⁿ⁻¹ = ______",
    "answer": "2",
    "analysis": "首项为1、公比 q = 1/2 的等比级数，和 S = 1/(1 − 1/2) = 2。",
    "id": "q406"
  },
  {
    "no": 408,
    "chapter": 5,
    "kp": "k19",
    "type": "fill",
    "difficulty": 3,
    "stem": "若级数 Σaₙ = s，则 Σ(aₙ − 2aₙ₊₁) = ______",
    "answer": "2a₁ − s",
    "analysis": "Σaₙ₊₁ = Σaₙ − a₁ = s − a₁，故 Σ(aₙ − 2aₙ₊₁) = s − 2(s − a₁) = 2a₁ − s。",
    "id": "q407"
  },
  {
    "no": 409,
    "chapter": 5,
    "kp": "k22",
    "type": "fill",
    "difficulty": 2,
    "stem": "将 ln x 展开成 x−1 的幂级数为______",
    "answer": "Σ(n从1到∞) (−1)ⁿ⁻¹(x−1)ⁿ/n，收敛域 0 < x ≤ 2",
    "analysis": "ln x = ln(1 + (x−1))，利用 ln(1+t) = Σ(−1)ⁿ⁻¹tⁿ/n（−1 < t ≤ 1），得 ln x = Σ(−1)ⁿ⁻¹(x−1)ⁿ/n，由 −1 < x−1 ≤ 1 得 0 < x ≤ 2。",
    "id": "q408"
  },
  {
    "no": 410,
    "chapter": 5,
    "kp": "k22",
    "type": "fill",
    "difficulty": 2,
    "stem": "幂级数 Σ(n从0到∞) (2n+1)xⁿ 的收敛域为______",
    "answer": "(−1, 1)",
    "analysis": "R = 1。x = 1 时通项 2n+1 → ∞，x = −1 时通项 (−1)ⁿ(2n+1) 不趋于0，均发散。收敛域 (−1,1)。",
    "id": "q409"
  },
  {
    "no": 411,
    "chapter": 5,
    "kp": "k22",
    "type": "fill",
    "difficulty": 1,
    "stem": "Σ(n从1到∞) (x−5)ⁿ/√n 的收敛半径为______",
    "answer": "1",
    "analysis": "系数 1/√n 的 n 次根趋于1，由根值判别法得收敛半径 R = 1。",
    "id": "q410"
  },
  {
    "no": 412,
    "chapter": 5,
    "kp": "k20",
    "type": "fill",
    "difficulty": 1,
    "stem": "若级数 Σ(n从1到∞) 1/n^(3a−1) 收敛，则 a 的取值范围是______",
    "answer": "a > 2/3",
    "analysis": "p 级数 Σ1/nᵖ 收敛当且仅当 p > 1，此处 p = 3a−1 > 1，解得 3a > 2，即 a > 2/3。",
    "id": "q411"
  },
  {
    "no": 413,
    "chapter": 5,
    "kp": "k19",
    "type": "fill",
    "difficulty": 1,
    "stem": "级数 Σuₙ 收敛的必要条件为______",
    "answer": "lim(n→∞) uₙ = 0",
    "analysis": "级数收敛必有通项趋于0，这是必要条件但不是充分条件（如调和级数通项趋于0但发散）。",
    "id": "q412"
  },
  {
    "no": 414,
    "chapter": 5,
    "kp": "k22",
    "type": "solve",
    "difficulty": 2,
    "stem": "把函数 y = 1/(x+1) 展开成 x−1 的幂级数。",
    "answer": "Σ(n从0到∞) (−1)ⁿ(x−1)ⁿ/2ⁿ⁺¹，收敛域 −1 < x < 3",
    "analysis": "1/(x+1) = 1/(2 + (x−1)) = (1/2)·1/(1 + (x−1)/2) = (1/2)Σ(−1)ⁿ((x−1)/2)ⁿ = Σ(−1)ⁿ(x−1)ⁿ/2ⁿ⁺¹。由 |(x−1)/2| < 1 得 −1 < x < 3。",
    "id": "q413"
  },
  {
    "no": 415,
    "chapter": 5,
    "kp": "k22",
    "type": "solve",
    "difficulty": 3,
    "stem": "将函数 1/(x²+4x+3) 展开为 x−1 的幂级数。",
    "answer": "Σ(n从0到∞) (−1)ⁿ(2ⁿ⁺¹−1)(x−1)ⁿ/2^(2n+3)，收敛域 −1 < x < 3",
    "analysis": "x²+4x+3 = (x+1)(x+3)，故 1/(x²+4x+3) = (1/2)[1/(x+1) − 1/(x+3)]。令 t = x−1：1/(t+2) = Σ(−1)ⁿtⁿ/2ⁿ⁺¹ (|t|<2)，1/(t+4) = Σ(−1)ⁿtⁿ/4ⁿ⁺¹ (|t|<4)。相减并乘 1/2 得 Σ(−1)ⁿtⁿ(1/2ⁿ⁺² − 1/2^(2n+3)) = Σ(−1)ⁿ(2ⁿ⁺¹−1)(x−1)ⁿ/2^(2n+3)，由 |t| < 2 得 −1 < x < 3。",
    "id": "q414"
  },
  {
    "no": 416,
    "chapter": 5,
    "kp": "k22",
    "type": "solve",
    "difficulty": 2,
    "stem": "将函数 f(x) = ln(x²+3x+2) 展开成 x 的幂级数。",
    "answer": "ln2 + Σ(n从1到∞) (−1)ⁿ⁻¹(1 + 1/2ⁿ)xⁿ/n，收敛域 −1 < x < 1",
    "analysis": "x²+3x+2 = (x+1)(x+2)，故 f(x) = ln(1+x) + ln2 + ln(1+x/2)。分别展开：ln(1+x) = Σ(−1)ⁿ⁻¹xⁿ/n (|x|<1)，ln(1+x/2) = Σ(−1)ⁿ⁻¹(x/2)ⁿ/n (|x|<2)。相加得 ln2 + Σ(−1)ⁿ⁻¹(1+1/2ⁿ)xⁿ/n，取公共收敛域 |x| < 1。",
    "id": "q415"
  },
  {
    "no": 417,
    "chapter": 5,
    "kp": "k22",
    "type": "solve",
    "difficulty": 3,
    "stem": "将函数 f(x) = 1/(2+x−x²) 展开成 x 的幂级数。",
    "answer": "Σ(n从0到∞) (1/3)(1/2ⁿ⁺¹ + (−1)ⁿ)xⁿ，收敛域 −1 < x < 1",
    "analysis": "2+x−x² = (2−x)(1+x)，部分分式 f(x) = (1/3)[1/(2−x) + 1/(1+x)]。其中 1/(2−x) = Σxⁿ/2ⁿ⁺¹ (|x|<2)，1/(1+x) = Σ(−1)ⁿxⁿ (|x|<1)。故 f(x) = (1/3)Σ(1/2ⁿ⁺¹+(−1)ⁿ)xⁿ，收敛域 |x| < 1。",
    "id": "q416"
  },
  {
    "no": 418,
    "chapter": 5,
    "kp": "k22",
    "type": "solve",
    "difficulty": 3,
    "stem": "将函数 f(x) = 1/(x²+x−6) 展开成 x+2 的幂级数。",
    "answer": "−(1/5)Σ(n从0到∞) [1/4ⁿ⁺¹ + (−1)ⁿ](x+2)ⁿ，收敛域 −3 < x < −1",
    "analysis": "令 t = x+2，则 x²+x−6 = (x+3)(x−2) = (t+1)(t−4)，f = (1/5)[1/(t−4) − 1/(t+1)]。1/(t−4) = −Σtⁿ/4ⁿ⁺¹ (|t|<4)，1/(t+1) = Σ(−1)ⁿtⁿ (|t|<1)。故 f = −(1/5)Σ[1/4ⁿ⁺¹+(−1)ⁿ](x+2)ⁿ，由 |t| < 1 得 −3 < x < −1。",
    "id": "q417"
  },
  {
    "no": 419,
    "chapter": 5,
    "kp": "k22",
    "type": "solve",
    "difficulty": 2,
    "stem": "把函数 f(x) = 5^(2x) 展开成 x−1 的幂级数。",
    "answer": "25Σ(n从0到∞) (2ln5)ⁿ(x−1)ⁿ/n!，收敛域 (−∞, +∞)",
    "analysis": "5^(2x) = e^(2x·ln5) = e^(2ln5)·e^(2ln5·(x−1)) = 25·Σ(2ln5)ⁿ(x−1)ⁿ/n!，对所有实数 x 收敛。",
    "id": "q418"
  },
  {
    "no": 420,
    "chapter": 5,
    "kp": "k22",
    "type": "solve",
    "difficulty": 3,
    "stem": "将 f(x) = 1/(x²+3x+2) 在 x = −3 处展开成幂级数。",
    "answer": "Σ(n从0到∞) (1 − 1/2ⁿ⁺¹)(x+3)ⁿ，收敛域 −4 < x < −2",
    "analysis": "令 t = x+3，则 x²+3x+2 = (x+1)(x+2) = (t−2)(t−1)，f = 1/(t−2) − 1/(t−1) = −(1/2)/(1−t/2) + 1/(1−t) = Σ(1 − 1/2ⁿ⁺¹)tⁿ。由 |t| < 1 得 −4 < x < −2。",
    "id": "q419"
  },
  {
    "no": 421,
    "chapter": 5,
    "kp": "k22",
    "type": "solve",
    "difficulty": 2,
    "stem": "将 f(x) = x/(x+2) 在 x = −3 处展开成幂级数。",
    "answer": "3 + 2Σ(n从1到∞) (x+3)ⁿ，收敛域 −4 < x < −2",
    "analysis": "x/(x+2) = 1 − 2/(x+2)。令 t = x+3，x+2 = t−1，2/(t−1) = −2/(1−t) = −2Σtⁿ。故 f = 1 + 2Σ(n从0到∞)tⁿ = 3 + 2Σ(n从1到∞)(x+3)ⁿ，由 |t| < 1 得 −4 < x < −2。",
    "id": "q420"
  },
  {
    "no": 422,
    "chapter": 5,
    "kp": "k22",
    "type": "solve",
    "difficulty": 3,
    "stem": "将函数 f(x) = x²/(x²+3x+2) 展开为 x 的幂级数。",
    "answer": "Σ(n从1到∞) (−1)ⁿ(1 − 2^(1−n))xⁿ，收敛域 −1 < x < 1",
    "analysis": "f = 1 − (3x+2)/((x+1)(x+2)) = 1 + 1/(x+1) − 4/(x+2)。其中 1/(x+1) = Σ(−1)ⁿxⁿ，4/(x+2) = 2Σ(−1)ⁿ(x/2)ⁿ。常数项相消（1+1−2=0），n ≥ 1 项系数为 (−1)ⁿ(1 − 2/2ⁿ) = (−1)ⁿ(1 − 2^(1−n))。故 f = Σ(n≥1)(−1)ⁿ(1−2^(1−n))xⁿ，|x| < 1。",
    "id": "q421"
  },
  {
    "no": 423,
    "chapter": 5,
    "kp": "k22",
    "type": "solve",
    "difficulty": 2,
    "stem": "将函数 f(x) = arctan x 展开为麦克劳林级数。",
    "answer": "Σ(n从0到∞) (−1)ⁿx^(2n+1)/(2n+1)，收敛域 −1 ≤ x ≤ 1",
    "analysis": "因 f′(x) = 1/(1+x²) = Σ(−1)ⁿx^(2n) (|x|<1)，逐项积分得 arctan x = Σ(−1)ⁿx^(2n+1)/(2n+1)。在 x = ±1 处由莱布尼茨判别法级数仍收敛，故收敛域 [−1,1]。",
    "id": "q422"
  },
  {
    "no": 424,
    "chapter": 5,
    "kp": "k22",
    "type": "solve",
    "difficulty": 3,
    "stem": "将函数 f(x) = ln(x/(1+x)) 展开成 x−1 的幂级数。",
    "answer": "−ln2 + Σ(n从1到∞) (−1)ⁿ⁻¹(1 − 1/2ⁿ)(x−1)ⁿ/n，收敛域 0 < x < 2",
    "analysis": "令 t = x−1：ln x = ln(1+t)，ln(1+x) = ln(2+t) = ln2 + ln(1+t/2)。故 f = ln(1+t) − ln2 − ln(1+t/2) = −ln2 + Σ(−1)ⁿ⁻¹(1 − 1/2ⁿ)tⁿ/n。由 |t| < 1 得 0 < x < 2。",
    "id": "q423"
  },
  {
    "no": 425,
    "chapter": 5,
    "kp": "k22",
    "type": "solve",
    "difficulty": 2,
    "stem": "求幂级数 Σ(n从1到∞) n·x^(n+1) 的和函数。",
    "answer": "S(x) = x²/(1−x)²，收敛域 −1 < x < 1",
    "analysis": "S = x²Σ(n从1到∞) n x^(n−1) = x²·d/dx[Σxⁿ] = x²·d/dx[x/(1−x)] = x²/(1−x)²，|x| < 1。",
    "id": "q424"
  },
  {
    "no": 426,
    "chapter": 5,
    "kp": "k22",
    "type": "solve",
    "difficulty": 2,
    "stem": "求幂级数 Σ(n从1到∞) (n/4ⁿ)x^(n−1) 的和函数。",
    "answer": "S(x) = 4/(4−x)²，收敛域 −4 < x < 4",
    "analysis": "S = (1/4)Σ(n从1到∞) n(x/4)^(n−1) = (1/4)·1/(1−x/4)² = (1/4)·16/(4−x)² = 4/(4−x)²，|x| < 4。",
    "id": "q425"
  },
  {
    "no": 427,
    "chapter": 5,
    "kp": "k22",
    "type": "solve",
    "difficulty": 2,
    "stem": "求幂级数 Σ(n从0到∞) (2n+1)xⁿ 的和函数。",
    "answer": "S(x) = (1+x)/(1−x)²，收敛域 −1 < x < 1",
    "analysis": "S = 2Σn xⁿ + Σxⁿ = 2x/(1−x)² + 1/(1−x) = (2x + 1 − x)/(1−x)² = (1+x)/(1−x)²，|x| < 1。",
    "id": "q426"
  },
  {
    "no": 428,
    "chapter": 5,
    "kp": "k22",
    "type": "solve",
    "difficulty": 3,
    "stem": "求幂级数 Σ(n从1到∞) n(n+1)xⁿ 的和函数。",
    "answer": "S(x) = 2x/(1−x)³，收敛域 −1 < x < 1",
    "analysis": "先有 Σ(n≥1)(n+1)xⁿ = d/dx[Σx^(n+1)] = d/dx[x²/(1−x)] = x(2−x)/(1−x)²。于是 S = x·d/dx[x(2−x)/(1−x)²] = x·2/(1−x)³ = 2x/(1−x)³，|x| < 1。",
    "id": "q427"
  },
  {
    "no": 429,
    "chapter": 5,
    "kp": "k22",
    "type": "solve",
    "difficulty": 2,
    "stem": "求幂级数 Σ(n从1到∞) (n−1)xⁿ 的和函数。",
    "answer": "S(x) = x²/(1−x)²，收敛域 −1 < x < 1",
    "analysis": "S = Σn xⁿ − Σxⁿ = x/(1−x)² − x/(1−x) = x[1 − (1−x)]/(1−x)² = x²/(1−x)²，|x| < 1。",
    "id": "q428"
  },
  {
    "no": 430,
    "chapter": 5,
    "kp": "k22",
    "type": "solve",
    "difficulty": 2,
    "stem": "求幂级数 Σ(n从1到∞) x^(n+1)/n 的和函数。",
    "answer": "S(x) = −x·ln(1−x)，收敛域 −1 ≤ x < 1",
    "analysis": "由 Σxⁿ/n = −ln(1−x)（−1 ≤ x < 1），两边乘 x 得 S(x) = −x ln(1−x)。x = −1 处为交错级数收敛，x = 1 处发散，故收敛域 [−1,1)。",
    "id": "q429"
  },
  {
    "id": "q430",
    "chapter": 5,
    "kp": "k20",
    "type": "choice",
    "difficulty": 1,
    "stem": "级数 Σ1/n² 是（  ）",
    "options": [
      "发散",
      "收敛",
      "条件收敛",
      "无法判断"
    ],
    "answer": "B",
    "analysis": "p 级数 Σ1/n^p 当 p>1 收敛，此处 p=2>1，收敛。"
  },
  {
    "id": "q431",
    "chapter": 5,
    "kp": "k21",
    "type": "choice",
    "difficulty": 1,
    "stem": "交错级数 Σ(−1)ⁿ/n（  ）",
    "options": [
      "发散",
      "条件收敛",
      "绝对收敛",
      "无法判断"
    ],
    "answer": "B",
    "analysis": "Σ1/n 发散故非绝对收敛；但 1/n 单调趋于 0，由莱布尼茨判别法 Σ(−1)ⁿ/n 收敛，故条件收敛。"
  },
  {
    "id": "q432",
    "chapter": 5,
    "kp": "k22",
    "type": "choice",
    "difficulty": 1,
    "stem": "幂级数 Σxⁿ 的收敛半径 R=（  ）",
    "options": [
      "0",
      "1",
      "∞",
      "2"
    ],
    "answer": "B",
    "analysis": "比值法 ρ=lim|a_{n+1}/a_n|=1，故 R=1/ρ=1。"
  },
  {
    "id": "q433",
    "chapter": 5,
    "kp": "k20",
    "type": "fill",
    "difficulty": 2,
    "stem": "级数 Σ 1/[n(n+1)] 的和为 ______",
    "answer": "1",
    "analysis": "裂项：1/[n(n+1)]=1/n−1/(n+1)，部分和 S_n=1−1/(n+1)→1。"
  },
  {
    "no": 431,
    "chapter": 6,
    "kp": "k24",
    "type": "choice",
    "difficulty": 1,
    "stem": "下列平面方程中，过 y 轴的方程是（ ）",
    "answer": "C",
    "analysis": "y 轴上点的坐标形如 (0,y,0)，代入验证：平面过 y 轴 ⟺ 常数项 D=0 且 y 的系数为 0。只有 x+z=0 满足：过原点且法向量 (1,0,1) 与 y 轴方向 (0,1,0) 垂直。故选 C。",
    "options": [
      "x+y+z=1",
      "x+y+z=0",
      "x+z=0",
      "x+z=1"
    ],
    "id": "q434"
  },
  {
    "no": 432,
    "chapter": 6,
    "kp": "k24",
    "type": "choice",
    "difficulty": 2,
    "stem": "直线 (x−1)/2 = y/1 = (z+1)/(−1) 与平面 x−y+z=1 的位置关系是（ ）",
    "answer": "B",
    "analysis": "直线方向 s=(2,1,−1)，平面法向 n=(1,−1,1)，s·n=2−1−1=0，故直线与平面平行或在平面内。取直线上点 (1,0,−1) 代入平面：1−0−1=0≠1，点不在平面上，故直线与平面平行但不重合。选 B。",
    "options": [
      "垂直",
      "平行",
      "直线在平面内",
      "夹角为 π/4"
    ],
    "id": "q435"
  },
  {
    "no": 433,
    "chapter": 6,
    "kp": "k24",
    "type": "choice",
    "difficulty": 2,
    "stem": "设直线 L₁: (x−1)/1 = (y−5)/1 = (z+3)/(−2) 与 L₂: {x−z=1, y+2z=3}，则 L₁ 与 L₂ 的夹角是（ ）",
    "answer": "C",
    "analysis": "L₁ 方向 s₁=(1,1,−2)。L₂ 为两平面交线，方向 s₂=(1,0,−1)×(0,1,2)=(1,−2,1)。cosθ=|s₁·s₂|/(|s₁||s₂|)=|1−2−2|/(√6·√6)=3/6=1/2，故 θ=π/3。选 C。",
    "options": [
      "π/6",
      "π/4",
      "π/3",
      "π/2"
    ],
    "id": "q436"
  },
  {
    "no": 434,
    "chapter": 6,
    "kp": "k24",
    "type": "choice",
    "difficulty": 2,
    "stem": "设直线 L: {x=t, y=2+t, z=1−2t} 及平面 π: 4x−2y+z=0，则直线 L（ ）",
    "answer": "B",
    "analysis": "直线方向 s=(1,1,−2)，平面法向 n=(4,−2,1)，s·n=4−2−2=0，故平行或在平面内。取 t=0 得点 (0,2,1)，代入平面：0−4+1=−3≠0，不在平面上。故直线平行于平面 π。选 B。",
    "options": [
      "在平面 π 上",
      "平行平面 π",
      "垂直平面 π",
      "与平面 π 斜交"
    ],
    "id": "q437"
  },
  {
    "no": 435,
    "chapter": 6,
    "kp": "k24",
    "type": "choice",
    "difficulty": 2,
    "stem": "设直线 L₁: (x+1)/1 = (y+5)/(−2) = (z+8)/1 与 L₂: {x−y=6, 2y+z=3}，则 L₁ 与 L₂ 的夹角为（ ）",
    "answer": "C",
    "analysis": "s₁=(1,−2,1)；L₂ 方向 s₂=(1,−1,0)×(0,2,1)=(−1,−1,2)。cosθ=|−1+2+2|/(√6·√6)=3/6=1/2，故 θ=π/3。选 C。",
    "options": [
      "π/6",
      "π/4",
      "π/3",
      "π/2"
    ],
    "id": "q438"
  },
  {
    "no": 436,
    "chapter": 6,
    "kp": "k24",
    "type": "choice",
    "difficulty": 1,
    "stem": "平面 x+3y−2z+6=0 和直线 {x=1−t, y=3−3t, z=1+2t} 的位置关系是（ ）",
    "answer": "C",
    "analysis": "平面法向 n=(1,3,−2)，直线方向 s=(−1,−3,2)=−n，方向向量与法向量平行，故直线与平面垂直。选 C。",
    "options": [
      "平行",
      "直线在平面内",
      "垂直",
      "相交但不垂直"
    ],
    "id": "q439"
  },
  {
    "no": 437,
    "chapter": 6,
    "kp": "k23",
    "type": "choice",
    "difficulty": 2,
    "stem": "设 a⃗, b⃗ 为两个非零向量，λ 为非零常数，若向量 a⃗+λb⃗ 垂直于向量 b⃗，则 λ 等于（ ）",
    "answer": "B",
    "analysis": "由 (a⃗+λb⃗)·b⃗=0 得 a⃗·b⃗+λ|b⃗|²=0，故 λ=−(a⃗·b⃗)/|b⃗|²。选 B。",
    "options": [
      "(a⃗·b⃗)/|b⃗|²",
      "−(a⃗·b⃗)/|b⃗|²",
      "1",
      "a⃗·b⃗"
    ],
    "id": "q440"
  },
  {
    "no": 438,
    "chapter": 6,
    "kp": "k23",
    "type": "choice",
    "difficulty": 2,
    "stem": "设 a⃗=(−1,1,2), b⃗=(3,0,4)，则向量 a⃗ 在向量 b⃗ 上的投影为（ ）",
    "answer": "B",
    "analysis": "标量投影 = (a⃗·b⃗)/|b⃗| = (−3+0+8)/√(9+16) = 5/5 = 1。选 B。",
    "options": [
      "5/√6",
      "1",
      "−5/√6",
      "−1"
    ],
    "id": "q441"
  },
  {
    "no": 439,
    "chapter": 6,
    "kp": "k24",
    "type": "choice",
    "difficulty": 1,
    "stem": "平面 x+ky−2z=9 与平面 2x+4y+3z=3 垂直，则 k=（ ）",
    "answer": "A",
    "analysis": "法向 n₁=(1,k,−2)，n₂=(2,4,3)，垂直则 n₁·n₂=2+4k−6=4k−4=0，故 k=1。选 A。",
    "options": [
      "1",
      "2",
      "1/4",
      "1/2"
    ],
    "id": "q442"
  },
  {
    "no": 440,
    "chapter": 6,
    "kp": "k24",
    "type": "choice",
    "difficulty": 2,
    "stem": "过点 (0,2,4) 且平行于平面 x+2z=1, y−3z=2 的直线方程为（ ）",
    "answer": "C",
    "analysis": "直线平行于两平面，方向同时垂直于两平面法向 n₁=(1,0,2), n₂=(0,1,−3)。s=n₁×n₂=(−2,3,1)。过 (0,2,4) 的直线为 x/(−2)=(y−2)/3=(z−4)/1。选 C。",
    "options": [
      "x/1 = (y−2)/(−3) = (z−4)/(−4)",
      "x/0 = (y−2)/1 = (z−4)/(−3)",
      "x/(−2) = (y−2)/3 = (z−4)/1",
      "−2x+3(y−2)+z−4=0"
    ],
    "id": "q443"
  },
  {
    "no": 441,
    "chapter": 6,
    "kp": "k24",
    "type": "choice",
    "difficulty": 3,
    "stem": "直线 L₁: (x−1)/(−3) = y/3 = (z+2)/5 与直线 L₂: {x+2y−z+5=0, 2x−y+z+6=0} 的位置关系是（ ）",
    "answer": "D",
    "analysis": "s₁=(−3,3,5)，L₂ 方向 s₂=(1,2,−1)×(2,−1,1)=(1,−3,−5)。s₁·s₂=−37≠0 故不垂直，也不平行。取 L₁ 上点 (1,0,−2)，L₂ 上点 (0,−11,−17)，混合积 [(−1,−11,−15), s₁, s₂] = (1,11,15)·(s₁×s₂)，s₁×s₂=(0,−10,6)，得 −110+90=−20≠0，两直线不共面，为异面直线。选 D。",
    "options": [
      "平行但不重合",
      "斜交",
      "垂直",
      "异面"
    ],
    "id": "q444"
  },
  {
    "no": 442,
    "chapter": 6,
    "kp": "k24",
    "type": "choice",
    "difficulty": 2,
    "stem": "直线 L: (x+3)/(−2) = (y+4)/(−7) = z/3 与平面 π: 4x−2y−2z−3=0 的位置关系是（ ）",
    "answer": "A",
    "analysis": "s=(−2,−7,3)，n=(4,−2,−2)，s·n=−8+14−6=0。取直线上点 (−3,−4,0)：−12+8−0−3=−7≠0，故直线平行于平面但不在其内。选 A。",
    "options": [
      "平行",
      "垂直相交",
      "直线 L 在 π 上",
      "相交但不垂直"
    ],
    "id": "q445"
  },
  {
    "no": 443,
    "chapter": 6,
    "kp": "k24",
    "type": "choice",
    "difficulty": 2,
    "stem": "平面 π₁: x−4y+z−2=0 和平面 π₂: 2x−2y−z−5=0 的夹角为（ ）",
    "answer": "B",
    "analysis": "n₁=(1,−4,1)，n₂=(2,−2,−1)。cosθ=|2+8−1|/(√18·√9)=9/(3√2·3)=1/√2，故 θ=π/4。选 B。",
    "options": [
      "π/6",
      "π/4",
      "π/2",
      "π/3"
    ],
    "id": "q446"
  },
  {
    "no": 444,
    "chapter": 6,
    "kp": "k24",
    "type": "choice",
    "difficulty": 2,
    "stem": "设有直线 L: {x+3y+2z+1=0, 2x−y−10z+3=0} 及平面 π: 4x−2y+z−2=0，则直线 L（ ）",
    "answer": "C",
    "analysis": "L 的方向 s=(1,3,2)×(2,−1,−10)=(−28,14,−7)=−7(4,−2,1)，与平面法向 n=(4,−2,1) 平行，故直线 L 垂直于平面 π。选 C。",
    "options": [
      "平行于 π",
      "在 π 上",
      "垂直于 π",
      "与 π 斜交"
    ],
    "id": "q447"
  },
  {
    "no": 445,
    "chapter": 6,
    "kp": "k23",
    "type": "fill",
    "difficulty": 1,
    "stem": "设向量 a⃗=(3,4,−2), b⃗=(2,1,k)，若 a⃗ 与 b⃗ 垂直，则 k=____",
    "answer": "k=5",
    "analysis": "a⃗·b⃗=3·2+4·1+(−2)k=10−2k=0，解得 k=5。",
    "id": "q448"
  },
  {
    "no": 446,
    "chapter": 6,
    "kp": "k23",
    "type": "fill",
    "difficulty": 2,
    "stem": "已知 |a⃗|=2, |b⃗|=√2，且 a⃗·b⃗=2，则 |a⃗×b⃗|=____",
    "answer": "2",
    "analysis": "由拉格朗日恒等式 |a⃗×b⃗|²=|a⃗|²|b⃗|²−(a⃗·b⃗)²=4·2−4=4，故 |a⃗×b⃗|=2。",
    "id": "q449"
  },
  {
    "no": 447,
    "chapter": 6,
    "kp": "k23",
    "type": "fill",
    "difficulty": 2,
    "stem": "已知三角形的三个顶点的坐标分别为 A(1,2,3), B(−2,1,2), C(2,0,4)，则三角形的面积是____",
    "answer": "√62/2",
    "analysis": "AB⃗=(−3,−1,−1)，AC⃗=(1,−2,1)，AB⃗×AC⃗=(−3,2,7)，模为 √(9+4+49)=√62。面积 S=|AB⃗×AC⃗|/2=√62/2。",
    "id": "q450"
  },
  {
    "no": 448,
    "chapter": 6,
    "kp": "k23",
    "type": "fill",
    "difficulty": 2,
    "stem": "设 (a⃗×b⃗)·c⃗=2，则 [(a⃗+b⃗)×(b⃗+c⃗)]·(c⃗+a⃗)=____",
    "answer": "4",
    "analysis": "(a⃗+b⃗)×(b⃗+c⃗)=a⃗×b⃗+a⃗×c⃗+b⃗×c⃗。与 (c⃗+a⃗) 点乘时，含相同向量的混合积均为 0，只剩 (a⃗×b⃗)·c⃗+(b⃗×c⃗)·a⃗。由混合积轮换性 (b⃗×c⃗)·a⃗=(a⃗×b⃗)·c⃗=2，故原式=2×2=4。",
    "id": "q451"
  },
  {
    "no": 449,
    "chapter": 6,
    "kp": "k23",
    "type": "fill",
    "difficulty": 2,
    "stem": "设 a⃗=(−1,1,0), b⃗=(2,1,−2)，求 Pr_b a⃗=____",
    "answer": "−1/3",
    "analysis": "a⃗ 在 b⃗ 上的投影 = (a⃗·b⃗)/|b⃗| = (−2+1+0)/√(4+1+4) = −1/3。",
    "id": "q452"
  },
  {
    "no": 450,
    "chapter": 6,
    "kp": "k23",
    "type": "fill",
    "difficulty": 2,
    "stem": "设 a⃗,b⃗,c⃗ 为单位向量，且 a⃗+b⃗+c⃗=0⃗，则 a⃗·b⃗+b⃗·c⃗+c⃗·a⃗=____",
    "answer": "−3/2",
    "analysis": "|a⃗+b⃗+c⃗|²=3+2(a⃗·b⃗+b⃗·c⃗+c⃗·a⃗)=0，故 a⃗·b⃗+b⃗·c⃗+c⃗·a⃗=−3/2。",
    "id": "q453"
  },
  {
    "no": 451,
    "chapter": 6,
    "kp": "k23",
    "type": "fill",
    "difficulty": 1,
    "stem": "设 a⃗=(3,6,1), b⃗=(2,4,k)，若 a⃗ ⊥ b⃗，则 k=____",
    "answer": "k=−30",
    "analysis": "a⃗·b⃗=6+24+k=30+k=0，故 k=−30。",
    "id": "q454"
  },
  {
    "no": 452,
    "chapter": 6,
    "kp": "k23",
    "type": "fill",
    "difficulty": 1,
    "stem": "设 a⃗=(3,6,1), b⃗=(2,4,k)，若 a⃗ // b⃗，则 k=____",
    "answer": "k=2/3",
    "analysis": "平行则对应坐标成比例：3/2=6/4=1/k，由 3/2=1/k 得 k=2/3。",
    "id": "q455"
  },
  {
    "no": 453,
    "chapter": 6,
    "kp": "k23",
    "type": "fill",
    "difficulty": 1,
    "stem": "平行于向量 a⃗=(6,7,−6) 的单位向量为____",
    "answer": "±(6,7,−6)/11",
    "analysis": "|a⃗|=√(36+49+36)=√121=11，故所求单位向量为 ±a⃗/|a⃗|=±(6/11, 7/11, −6/11)。",
    "id": "q456"
  },
  {
    "no": 454,
    "chapter": 6,
    "kp": "k24",
    "type": "fill",
    "difficulty": 1,
    "stem": "求点 (2,1,0) 到平面 3x+4y+5z=0 的距离 d=____",
    "answer": "√2",
    "analysis": "d=|3·2+4·1+0|/√(9+16+25)=10/√50=10/(5√2)=√2。",
    "id": "q457"
  },
  {
    "no": 455,
    "chapter": 6,
    "kp": "k24",
    "type": "fill",
    "difficulty": 1,
    "stem": "点 P₀(−1,2,−2) 到平面 2x+y−2z+5=0 的距离为____",
    "answer": "3",
    "analysis": "d=|2(−1)+2−2(−2)+5|/√(4+1+4)=|−2+2+4+5|/3=9/3=3。",
    "id": "q458"
  },
  {
    "no": 456,
    "chapter": 6,
    "kp": "k24",
    "type": "fill",
    "difficulty": 1,
    "stem": "过点 (0,−2,3) 且与平面 3x−y+2z−2=0 平行的平面方程为____",
    "answer": "3x−y+2z−8=0",
    "analysis": "平行平面法向相同，设为 3x−y+2z+D=0。代入 (0,−2,3)：0+2+6+D=0，D=−8。故 3x−y+2z−8=0。",
    "id": "q459"
  },
  {
    "no": 457,
    "chapter": 6,
    "kp": "k24",
    "type": "fill",
    "difficulty": 2,
    "stem": "直线 x/(−1) = (y−1)/1 = (z−1)/2 与平面 2x+y−z−3=0 的夹角为____",
    "answer": "π/6",
    "analysis": "s=(−1,1,2)，n=(2,1,−1)。sinθ=|s·n|/(|s||n|)=|−2+1−2|/(√6·√6)=3/6=1/2，故直线与平面的夹角 θ=π/6。",
    "id": "q460"
  },
  {
    "no": 458,
    "chapter": 6,
    "kp": "k24",
    "type": "fill",
    "difficulty": 2,
    "stem": "过点 M(1,2,−1) 且与直线 {x=−t+2, y=3t−4, z=t−1} 垂直的平面方程为____",
    "answer": "x−3y−z+4=0",
    "analysis": "直线方向 s=(−1,3,1) 即所求平面法向。平面：(−1)(x−1)+3(y−2)+(z+1)=0，化简得 −x+3y+z−4=0，即 x−3y−z+4=0。",
    "id": "q461"
  },
  {
    "no": 459,
    "chapter": 6,
    "kp": "k24",
    "type": "fill",
    "difficulty": 2,
    "stem": "过点 (−3,1,−2) 和 (3,0,5) 且平行于 x 轴的平面方程为____",
    "answer": "7y+z−5=0",
    "analysis": "平行于 x 轴则法向形如 (0,b,c)，平面为 by+cz+d=0。代入两点：b−2c+d=0，5c+d=0。解得 b=7c, d=−5c，故 7y+z−5=0。",
    "id": "q462"
  },
  {
    "no": 460,
    "chapter": 6,
    "kp": "k24",
    "type": "fill",
    "difficulty": 2,
    "stem": "通过两点 (1,1,1) 和 (2,2,2) 且与平面 x+y−z=0 垂直的平面方程是____",
    "answer": "x−y=0",
    "analysis": "所求平面含方向 (1,1,1)，且垂直于已知平面，法向同时垂直于 (1,1,1) 与 (1,1,−1)：(1,1,1)×(1,1,−1)=(−2,2,0)，取 n=(1,−1,0)。过 (1,1,1)：(x−1)−(y−1)=0，即 x−y=0。",
    "id": "q463"
  },
  {
    "no": 461,
    "chapter": 6,
    "kp": "k24",
    "type": "fill",
    "difficulty": 1,
    "stem": "过点 M₀(0,1,0) 且垂直于平面 3x−y+2=0 的直线方程是____",
    "answer": "x/3 = (y−1)/(−1), z=0（即 x=3t, y=1−t, z=0）",
    "analysis": "直线方向取平面法向 (3,−1,0)，过 (0,1,0)：x/3=(y−1)/(−1)=z/0，即 x=3t, y=1−t, z=0。",
    "id": "q464"
  },
  {
    "no": 462,
    "chapter": 6,
    "kp": "k23",
    "type": "fill",
    "difficulty": 1,
    "stem": "与平面 x−y+2z−6=0 垂直的单位向量为____",
    "answer": "±(1,−1,2)/√6",
    "analysis": "平面法向 n=(1,−1,2)，|n|=√6，故与平面垂直的单位向量为 ±n/|n|=±(1,−1,2)/√6。",
    "id": "q465"
  },
  {
    "no": 463,
    "chapter": 6,
    "kp": "k24",
    "type": "fill",
    "difficulty": 1,
    "stem": "点 M(3,2,−1) 到平面 x+y+z−1=0 的距离为____",
    "answer": "√3",
    "analysis": "d=|3+2−1−1|/√3=3/√3=√3。",
    "id": "q466"
  },
  {
    "no": 464,
    "chapter": 6,
    "kp": "k24",
    "type": "fill",
    "difficulty": 2,
    "stem": "平面 x−y+z+3=0 与平面 2x−2y+2z+3=0 之间的距离 d=____",
    "answer": "√3/2",
    "analysis": "第二式化为 x−y+z+3/2=0，两平面平行。距离 d=|3−3/2|/√(1+1+1)=(3/2)/√3=√3/2。",
    "id": "q467"
  },
  {
    "no": 465,
    "chapter": 6,
    "kp": "k24",
    "type": "fill",
    "difficulty": 1,
    "stem": "过原点且与直线 (x−1)/2 = (y+1)/1 = (z+3)/(−3) 垂直的平面方程为____",
    "answer": "2x+y−3z=0",
    "analysis": "直线方向 s=(2,1,−3) 即平面法向，过原点：2x+y−3z=0。",
    "id": "q468"
  },
  {
    "no": 466,
    "chapter": 6,
    "kp": "k24",
    "type": "fill",
    "difficulty": 3,
    "stem": "过点 A(3,2,1) 且平行于直线 L₁: (x−1)/1 = (y+2)/(−2) = (z−2)/1 及 L₂: {x=2t+3, y=t−1, z=10} 的平面方程为____",
    "answer": "x−2y−5z+6=0",
    "analysis": "s₁=(1,−2,1)，s₂=(2,1,0)，所求平面法向 n=s₁×s₂=(−1,2,5)。过 A(3,2,1)：−(x−3)+2(y−2)+5(z−1)=0，化简得 −x+2y+5z−6=0，即 x−2y−5z+6=0。",
    "id": "q469"
  },
  {
    "no": 467,
    "chapter": 6,
    "kp": "k24",
    "type": "fill",
    "difficulty": 2,
    "stem": "点 M(3,−4,4) 到直线 (x−4)/2 = (y−5)/(−2) = (z−2)/1 的距离为____",
    "answer": "5√2",
    "analysis": "直线上点 P₀=(4,5,2)，s=(2,−2,1)，P₀M⃗=(−1,−9,2)。P₀M⃗×s=(−5,5,20)，模=√450=15√2，|s|=3。d=15√2/3=5√2。",
    "id": "q470"
  },
  {
    "no": 468,
    "chapter": 6,
    "kp": "k24",
    "type": "fill",
    "difficulty": 2,
    "stem": "通过 ox 轴和点 M(1,−2,1) 的平面方程为____",
    "answer": "y+2z=0",
    "analysis": "平面过原点，含 x 轴方向 (1,0,0) 及 OM⃗=(1,−2,1)。法向 n=(1,0,0)×(1,−2,1)=(0,−1,−2)。平面：−y−2z=0，即 y+2z=0。",
    "id": "q471"
  },
  {
    "no": 469,
    "chapter": 6,
    "kp": "k24",
    "type": "fill",
    "difficulty": 2,
    "stem": "平行于 x 轴，且过点 M₁(4,0,−2) 及 M₂(5,1,7) 的平面方程为____",
    "answer": "9y−z−2=0",
    "analysis": "法向形如 (0,b,c)。代入两点：−2c+d=0，b+7c+d=0 ⟹ b=−9c，d=2c。故 −9y+z+2=0，即 9y−z−2=0。",
    "id": "q472"
  },
  {
    "no": 470,
    "chapter": 6,
    "kp": "k24",
    "type": "fill",
    "difficulty": 1,
    "stem": "过点 M₀(1,−2,3) 且平行于 yoz 面的平面方程为____",
    "answer": "x=1",
    "analysis": "yoz 面为 x=0，法向 (1,0,0)。平行平面过 (1,−2,3)，故为 x=1。",
    "id": "q473"
  },
  {
    "no": 471,
    "chapter": 6,
    "kp": "k24",
    "type": "fill",
    "difficulty": 2,
    "stem": "直线 (x−7)/5 = (y−4)/1 = (z−5)/4 与平面 3x−y+2z=5 的交点为____",
    "answer": "(2,3,1)",
    "analysis": "设 x=7+5t, y=4+t, z=5+4t。代入平面：3(7+5t)−(4+t)+2(5+4t)=27+22t=5，得 t=−1。交点 (2,3,1)。",
    "id": "q474"
  },
  {
    "no": 472,
    "chapter": 6,
    "kp": "k24",
    "type": "fill",
    "difficulty": 3,
    "stem": "过点 M₀(3,1,−2) 和直线 (x−4)/5 = (y+3)/2 = z/1 的平面方程为____",
    "answer": "8x−9y−22z−59=0",
    "analysis": "直线上点 P=(4,−3,0)，s=(5,2,1)，PM₀⃗=(−1,4,−2)。法向 n=s×PM₀⃗=(−8,9,22)。过 M₀：−8(x−3)+9(y−1)+22(z+2)=0，即 8x−9y−22z−59=0。",
    "id": "q475"
  },
  {
    "no": 473,
    "chapter": 6,
    "kp": "k24",
    "type": "fill",
    "difficulty": 2,
    "stem": "由点 P(1,2,3) 向直线 L: (x−4)/2 = (y+5)/(−2) = (z−1)/1 作垂线，则垂足坐标为____",
    "answer": "(0,−1,−1)",
    "analysis": "设垂足 F=(4+2t,−5−2t,1+t)，PF⃗=(3+2t,−7−2t,−2+t)。由 PF⃗·s=0：2(3+2t)−2(−7−2t)+(−2+t)=18+9t=0，t=−2。故 F=(0,−1,−1)。",
    "id": "q476"
  },
  {
    "no": 474,
    "chapter": 6,
    "kp": "k24",
    "type": "fill",
    "difficulty": 2,
    "stem": "点 M₀(1,2,3) 到直线 L: x/1 = (y−4)/(−3) = (z−3)/(−2) 的距离为____",
    "answer": "√6/2",
    "analysis": "直线上点 P₀=(0,4,3)，s=(1,−3,−2)，P₀M₀⃗=(1,−2,0)。叉积 P₀M₀⃗×s=(4,2,−1)，模 √21；|s|=√14。d=√21/√14=√(3/2)=√6/2。",
    "id": "q477"
  },
  {
    "no": 475,
    "chapter": 6,
    "kp": "k24",
    "type": "fill",
    "difficulty": 2,
    "stem": "直线 L₁: (x−1)/1 = y/(−4) = (z+3)/1 与 L₂: x/2 = (y+3)/(−2) = z/(−1) 之间的夹角 θ=____",
    "answer": "π/4",
    "analysis": "s₁=(1,−4,1)，s₂=(2,−2,−1)。cosθ=|2+8−1|/(√18·√9)=9/(3√2·3)=1/√2，故 θ=π/4。",
    "id": "q478"
  },
  {
    "no": 476,
    "chapter": 6,
    "kp": "k24",
    "type": "fill",
    "difficulty": 1,
    "stem": "点 M₀(1,2,1) 到平面 x+2y+2z−10=0 的距离为____",
    "answer": "1",
    "analysis": "d=|1+4+2−10|/√(1+4+4)=3/3=1。",
    "id": "q479"
  },
  {
    "no": 477,
    "chapter": 6,
    "kp": "k24",
    "type": "fill",
    "difficulty": 1,
    "stem": "点 M(4,−2,3) 与点 N(−2,1,3) 之间的距离为____",
    "answer": "3√5",
    "analysis": "|MN|=√((−2−4)²+(1+2)²+(3−3)²)=√(36+9)=√45=3√5。",
    "id": "q480"
  },
  {
    "no": 478,
    "chapter": 6,
    "kp": "k24",
    "type": "fill",
    "difficulty": 1,
    "stem": "两平行平面 x−2y−2z−12=0 和 x−2y−2z−6=0 之间的距离为____",
    "answer": "2",
    "analysis": "d=|−12−(−6)|/√(1+4+4)=6/3=2。",
    "id": "q481"
  },
  {
    "no": 479,
    "chapter": 6,
    "kp": "k23",
    "type": "fill",
    "difficulty": 2,
    "stem": "若 a⃗=(2,1,−3)，a⃗//b⃗，a⃗·b⃗=3，则 b⃗=____",
    "answer": "b⃗=(3/7, 3/14, −9/14)",
    "analysis": "设 b⃗=λa⃗，则 a⃗·b⃗=λ|a⃗|²=λ(4+1+9)=14λ=3，λ=3/14。故 b⃗=(3/14)(2,1,−3)=(3/7, 3/14, −9/14)。",
    "id": "q482"
  },
  {
    "no": 480,
    "chapter": 6,
    "kp": "k23",
    "type": "fill",
    "difficulty": 2,
    "stem": "已知三点 M(1,1,1), A(2,2,1) 和 B(2,1,2)，则 ∠AMB=____",
    "answer": "π/3",
    "analysis": "MA⃗=(1,1,0)，MB⃗=(1,0,1)。cos∠AMB=(1+0+0)/(√2·√2)=1/2，故 ∠AMB=π/3。",
    "id": "q483"
  },
  {
    "no": 481,
    "chapter": 6,
    "kp": "k23",
    "type": "fill",
    "difficulty": 2,
    "stem": "已知 a⃗=3i⃗−j⃗−2k⃗, b⃗=i⃗+2j⃗−k⃗，则 a⃗,b⃗ 夹角余弦为____",
    "answer": "√21/14（即 3/(2√21)）",
    "analysis": "a⃗=(3,−1,−2)，b⃗=(1,2,−1)。a⃗·b⃗=3−2+2=3，|a⃗|=√14，|b⃗|=√6。cos=3/(√14·√6)=3/√84=3/(2√21)=√21/14。",
    "id": "q484"
  },
  {
    "no": 482,
    "chapter": 6,
    "kp": "k23",
    "type": "fill",
    "difficulty": 2,
    "stem": "已知 OA⃗=i⃗+3k⃗, OB⃗=j⃗+3k⃗，则三角形 OAB 的面积 S=____",
    "answer": "√19/2",
    "analysis": "OA⃗=(1,0,3)，OB⃗=(0,1,3)，OA⃗×OB⃗=(−3,−3,1)，模 √(9+9+1)=√19。面积 S=√19/2。",
    "id": "q485"
  },
  {
    "no": 483,
    "chapter": 6,
    "kp": "k24",
    "type": "fill",
    "difficulty": 1,
    "stem": "过点 P(1,−1,2) 且平行于平面 2x−3y+z+1=0 的平面方程为____",
    "answer": "2x−3y+z−7=0",
    "analysis": "设 2x−3y+z+D=0，代入 P：2+3+2+D=0，D=−7。故 2x−3y+z−7=0。",
    "id": "q486"
  },
  {
    "no": 484,
    "chapter": 6,
    "kp": "k24",
    "type": "fill",
    "difficulty": 2,
    "stem": "直线 (x+2)/2 = (y−2)/(−1) = z/3 与平面 2x−3y+1=0 的交点为____",
    "answer": "(4/7, 5/7, 27/7)",
    "analysis": "设 x=−2+2t, y=2−t, z=3t。代入平面：2(−2+2t)−3(2−t)+1=7t−9=0，t=9/7。交点 (4/7, 5/7, 27/7)。",
    "id": "q487"
  },
  {
    "no": 485,
    "chapter": 6,
    "kp": "k24",
    "type": "solve",
    "difficulty": 2,
    "stem": "求经过点 A(1,−2,1) 和点 B(−1,0,1) 且垂直于平面 x−y+2z=2 的平面方程。",
    "answer": "x+y+1=0",
    "analysis": "AB⃗=(−2,2,0)，已知平面法向 n₀=(1,−1,2)。所求平面法向 n=AB⃗×n₀=(4,4,0)∥(1,1,0)。过 A：(x−1)+(y+2)=0，即 x+y+1=0。验证 n·n₀=1−1+0=0，两平面垂直。",
    "id": "q488"
  },
  {
    "no": 486,
    "chapter": 6,
    "kp": "k24",
    "type": "solve",
    "difficulty": 3,
    "stem": "求过原点且与两直线 L₁: {x=1, y=−1+t, z=2+t}, L₂: (x+1)/1 = (y+2)/2 = (z−1)/1 都平行的平面方程。",
    "answer": "x−y+z=0",
    "analysis": "s₁=(0,1,1)，s₂=(1,2,1)。所求平面法向 n=s₁×s₂=(−1,1,−1)。过原点：−x+y−z=0，即 x−y+z=0。",
    "id": "q489"
  },
  {
    "no": 487,
    "chapter": 6,
    "kp": "k24",
    "type": "solve",
    "difficulty": 3,
    "stem": "求经过直线 L: {x+2y−z=6, x−2y+z=0} 且垂直于平面 x+2y+z=0 的平面方程。",
    "answer": "3x−2y+z−6=0",
    "analysis": "L 的方向 s=(1,2,−1)×(1,−2,1)=(0,−2,−4)∥(0,1,2)；取 L 上点 P：两式相加得 x=3，令 y=0 得 z=−3，即 P=(3,0,−3)。已知平面法向 n₀=(1,2,1)，所求平面法向 n=s×n₀=(−3,2,−1)。过 P：−3(x−3)+2y−(z+3)=0，即 3x−2y+z−6=0。",
    "id": "q490"
  },
  {
    "no": 488,
    "chapter": 6,
    "kp": "k24",
    "type": "solve",
    "difficulty": 2,
    "stem": "求经过点 (1,1,1) 且平行于直线 {2x−y−3z=0, x−2y−5z=1} 的直线方程。",
    "answer": "(x−1)/(−1) = (y−1)/7 = (z−1)/(−3)（等价于 (x−1)/1 = (y−1)/(−7) = (z−1)/3）",
    "analysis": "已知直线方向 s=(2,−1,−3)×(1,−2,−5)=(−1,7,−3)。所求直线与之平行且过 (1,1,1)：(x−1)/(−1)=(y−1)/7=(z−1)/(−3)。",
    "id": "q491"
  },
  {
    "no": 489,
    "chapter": 6,
    "kp": "k24",
    "type": "solve",
    "difficulty": 3,
    "stem": "求过点 A(−1,0,4) 且平行于平面 3x−4y+z−10=0，又与直线 (x+1)/1 = (y−3)/1 = z/2 相交的直线方程。",
    "answer": "(x+1)/16 = y/19 = (z−4)/28",
    "analysis": "设交点 Q 在已知直线上：Q=(−1+t, 3+t, 2t)。所求方向 AQ⃗=(t, 3+t, 2t−4)。平行平面要求 AQ⃗·(3,−4,1)=3t−4(3+t)+(2t−4)=t−16=0，得 t=16，Q=(15,19,32)，AQ⃗=(16,19,28)。直线：(x+1)/16=y/19=(z−4)/28。",
    "id": "q492"
  },
  {
    "no": 490,
    "chapter": 6,
    "kp": "k24",
    "type": "solve",
    "difficulty": 3,
    "stem": "求过点 M(2,−1,3) 且与直线 L₁: (x+1)/2 = y/(−1) = (z+2)/1 相交且平行于平面 3x−2y+z+5=0 的直线方程。",
    "answer": "(x−2)/5 = (y+1)/(−7) = (z−3)/(−29)",
    "analysis": "设 L₁ 上交点 Q=(−1+2t, −t, −2+t)。MQ⃗=(−3+2t, −t+1, −5+t)。平行平面要求 MQ⃗·(3,−2,1)=3(−3+2t)−2(−t+1)+(−5+t)=9t−16=0，t=16/9，Q=(23/9,−16/9,−2/9)，MQ⃗=(5/9,−7/9,−29/9)∥(5,−7,−29)。直线：(x−2)/5=(y+1)/(−7)=(z−3)/(−29)。",
    "id": "q493"
  },
  {
    "no": 491,
    "chapter": 6,
    "kp": "k24",
    "type": "solve",
    "difficulty": 2,
    "stem": "求通过点 M₀(2,−1,4) 和 z 轴的平面方程。",
    "answer": "x+2y=0",
    "analysis": "平面过原点，含 z 轴方向 (0,0,1) 及 OM₀⃗=(2,−1,4)。法向 n=(0,0,1)×(2,−1,4)=(1,2,0)。平面：x+2y=0。",
    "id": "q494"
  },
  {
    "no": 492,
    "chapter": 6,
    "kp": "k24",
    "type": "solve",
    "difficulty": 3,
    "stem": "求过点 M(2,1,3) 且与直线 (x+1)/3 = (y−1)/2 = z/(−1) 垂直相交的直线方程。",
    "answer": "(x−2)/(−2) = (y−1)/1 = (z−3)/(−4)",
    "analysis": "设垂足 Q=(−1+3t, 1+2t, −t)，MQ⃗=(−3+3t, 2t, −t−3)。由 MQ⃗·s=3(−3+3t)+2(2t)−(−t−3)=14t−6=0，t=3/7，Q=(2/7,13/7,−3/7)，MQ⃗=(−12/7,6/7,−24/7)∥(−2,1,−4)。直线：(x−2)/(−2)=(y−1)/1=(z−3)/(−4)。",
    "id": "q495"
  },
  {
    "no": 493,
    "chapter": 6,
    "kp": "k24",
    "type": "solve",
    "difficulty": 3,
    "stem": "已知 l₁: (x−3)/0 = (y−2)/2 = (z−1)/3, l₂: (x+2)/3 = (y−3)/1 = z/(−2)，求直线 l₁ 与 l₂ 之间的距离。",
    "answer": "50/√166 = 25√166/83",
    "analysis": "P₁=(3,2,1), s₁=(0,2,3)；P₂=(−2,3,0), s₂=(3,1,−2)。两直线不平行也不相交（为异面直线）。s₁×s₂=(−7,9,−6)，|s₁×s₂|=√166。P₁P₂⃗=(−5,1,−1)，混合积 =|(−5,1,−1)·(−7,9,−6)|=|35+9+6|=50。距离 d=50/√166=25√166/83。",
    "id": "q496"
  },
  {
    "no": 494,
    "chapter": 6,
    "kp": "k24",
    "type": "solve",
    "difficulty": 3,
    "stem": "一直线通过直线 (x−3)/2 = (y+1)/(−1) = (z−1)/5 与平面 3x−4y+2z−1=0 的交点，且通过点 M(3,−3,0)，求此直线方程。",
    "answer": "(x−3)/(−14) = (y+3)/27 = z/(−25)",
    "analysis": "设交点：x=3+2t, y=−1−t, z=1+5t。代入平面：3(3+2t)−4(−1−t)+2(1+5t)−1=14+20t=0，t=−7/10，Q=(8/5,−3/10,−5/2)。MQ⃗=(−7/5,27/10,−5/2)∥(−14,27,−25)。直线：(x−3)/(−14)=(y+3)/27=z/(−25)。",
    "id": "q497"
  },
  {
    "no": 495,
    "chapter": 6,
    "kp": "k24",
    "type": "solve",
    "difficulty": 2,
    "stem": "求通过点 M₁(2,−3,4) 且和直线 (x+2)/1 = (y−3)/(−1) = (z+1)/1, (x+4)/2 = (y−0)/1 = (z−4)/3 都垂直的直线方程。",
    "answer": "(x−2)/(−4) = (y+3)/(−1) = (z−4)/3",
    "analysis": "s₁=(1,−1,1)，s₂=(2,1,3)。所求直线方向同时垂直两者：s=s₁×s₂=(−4,−1,3)。过 M₁：(x−2)/(−4)=(y+3)/(−1)=(z−4)/3。",
    "id": "q498"
  },
  {
    "no": 496,
    "chapter": 6,
    "kp": "k24",
    "type": "solve",
    "difficulty": 3,
    "stem": "求通过直线 L: (x−2)/5 = (y+1)/2 = (z−2)/4 且垂直于平面 π: x+4y−3z+7=0 的平面方程。",
    "answer": "22x−19y−18z−27=0",
    "analysis": "L 上点 P=(2,−1,2)，方向 s=(5,2,4)；π 的法向 n₀=(1,4,−3)。所求平面法向 n=s×n₀=(−22,19,18)。过 P：−22(x−2)+19(y+1)+18(z−2)=0，即 22x−19y−18z−27=0。",
    "id": "q499"
  },
  {
    "no": 497,
    "chapter": 6,
    "kp": "k24",
    "type": "solve",
    "difficulty": 3,
    "stem": "求过点 M₀(4,−3,1) 且与两直线 x/6 = y/2 = z/(−3), L₂: {4x−5y+19=0, 2y−4z+10=0} 都平行的平面方程。",
    "answer": "16x−27y+14z−159=0",
    "analysis": "s₁=(6,2,−3)；L₂ 方向 s₂=(4,−5,0)×(0,2,−4)=(20,16,8)∥(5,4,2)。平面法向 n=s₁×s₂=(16,−27,14)。过 M₀：16(x−4)−27(y+3)+14(z−1)=0，即 16x−27y+14z−159=0。",
    "id": "q500"
  },
  {
    "no": 498,
    "chapter": 6,
    "kp": "k24",
    "type": "solve",
    "difficulty": 3,
    "stem": "求过点 (−1,2,3) 垂直于直线 x/4 = y/5 = z/6 且与平面 7x+8y+9z+10=0 平行的直线方程。",
    "answer": "(x+1)/1 = (y−2)/(−2) = (z−3)/1",
    "analysis": "已知直线方向 s₁=(4,5,6)，平面法向 n=(7,8,9)。所求方向同时垂直二者：s=s₁×n=(−3,6,−3)∥(1,−2,1)。直线：(x+1)/1=(y−2)/(−2)=(z−3)/1。",
    "id": "q501"
  },
  {
    "no": 499,
    "chapter": 6,
    "kp": "k24",
    "type": "solve",
    "difficulty": 2,
    "stem": "求点 (1,0,−1) 在平面 x+y−z+1=0 上的投影点。",
    "answer": "(0,−1,0)",
    "analysis": "平面法向 n=(1,1,−1)。点 P=(1,0,−1) 代入平面左端得 1+0+1+1=3，|n|²=3。投影点 = P − (3/3)n = (1,0,−1)−(1,1,−1)=(0,−1,0)。",
    "id": "q502"
  },
  {
    "no": 500,
    "chapter": 6,
    "kp": "k24",
    "type": "solve",
    "difficulty": 1,
    "stem": "经过点 (2,0,−1) 且平行于 y 轴的直线方程。",
    "answer": "x=2, z=−1（即 (x−2)/0 = y/1 = (z+1)/0）",
    "analysis": "y 轴方向为 (0,1,0)，过 (2,0,−1) 的直线参数方程：x=2, y=t, z=−1，即 x=2, z=−1。",
    "id": "q503"
  }
];

/* 题库版本号：题库内容变更时递增，触发本地缓存自动迁移 */
const BANK_VERSION = 503;

if (typeof module !== 'undefined') module.exports = { QUESTION_BANK, BANK_VERSION };
