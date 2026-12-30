# 电磁参数计算平台_EM-Lab_v9：介电损耗分解

本模块把相对复介电常数的损耗量 ε″分为传导项和极化项。它不是反射损耗 RL 的加性分解，也不直接代表两种机制的吸收功率比例。

## 约定与单位

- ε* = ε′ − jε″，时间约定 exp(jωt)，ω = 2πf。
- 导入频率转换为 GHz；计算 ω 时使用 Hz。
- ε₀ = 8.8541878128 × 10⁻¹² F/m；σ 单位 S/m；τ 单位 s。
- 输入有符号虚部时，使用平台已有的虚部约定转换为 ε″，不会取绝对值。

## 方法一：复介电常数联合拟合

### Cole–Cole 展宽弛豫（可选；v5 默认自动选型）

```text
epsilon*(omega) = epsilonInfinity
               + sum_k deltaEpsilon_k / (1 + (j*omega*tau_k)^(1-alpha_k))
               - j*sigma/(epsilon0*omega)

beta_k = 1-alpha_k; q_k = (omega*tau_k)^beta_k; theta_k = beta_k*pi/2
a_k = 1 + q_k*cos(theta_k); b_k = q_k*sin(theta_k)
epsilonRealFit = epsilonInfinity + sum_k deltaEpsilon_k*a_k/(a_k^2+b_k^2)
polarizationLoss = sum_k deltaEpsilon_k*b_k/(a_k^2+b_k^2)
conductionLoss = sigma/(epsilon0*omega)
```

本版 α 定义为展宽参数，0 ≤ α ≤ 0.95，α=0 对应 Debye；文献中也有使用 β=1−α 的指数约定，比较时须核对定义。正频率使用主值复幂。每项 Δε、τ、α 独立拟合，支持 1–3 项，非负 ε∞、Δε、σ。α 上限 0.95 是软件搜索限制，用于减轻 α→1 时与常量背景和电导项的不可辨识性，不是材料物理上限。

对给定 log₁₀(fᵣ)、α，复响应仍对 ε∞、Δε、σ 线性，沿用非负线性最小二乘；对频率和 α 用 24 个初值的 Nelder–Mead 搜索，最多每初值 1800 次迭代。先计算同项数 Debye 解，把它作为 α=0 的可行解和部分搜索起点，保证目标误差不高于该嵌套基准。它不保证全局最优或机制唯一。α 接近 0 或 0.95 时显示相应提示；零强度项的 α 没有可辨识意义。

Cole–Cole 联合拟合至少需要 max(10, 2×(2+3×项数)) 个频点。频率搜索范围、通道权重、抽样上限、取消与残差定义沿用下述规则。界面报告同项数 Debye 的 RMSE 对照；没有把 Cole–Cole 自动纳入 v3 的模型选择，以便独立试验展宽模型。

非负 Cole–Cole 叠加的实部仍随频率单调下降。它适合描述宽弛豫分布，却不能描述实部回升的共振色散。更多项数或更低残差不意味着微观机制被证明，也不能确保传导／极化分解唯一。若 α=0，仍把该项记入 Cole–Cole 分量列，标明这是退化极限，而不重复计入 Debye 列。

### Debye / Lorentz 模型（保留）

可使用 1–3 项被动 Debye 模型，或 1 项 Debye 背景加 1–3 项 Lorentz 共振，并与频率无关的电导项联合拟合：

```text
epsilon*(omega) = epsilonInfinity
               + sum_k deltaEpsilon_k / (1 + j*omega*tau_k)
               + sum_l A_l*omega0_l^2 / (omega0_l^2 - omega^2 + j*gamma_l*omega)
               - j*sigma / (epsilon0*omega)

x_l = f / f0_l; g_l = gamma_l / omega0_l
den_l = (1-x_l^2)^2 + (g_l*x_l)^2
epsilonRealFit = epsilonInfinity + sum_k deltaEpsilon_k/(1+(omega*tau_k)^2)
               + sum_l A_l*(1-x_l^2)/den_l
polarizationLoss = sum_k deltaEpsilon_k*omega*tau_k/(1+(omega*tau_k)^2)
                 + sum_l A_l*g_l*x_l/den_l
conductionLoss = sigma/(epsilon0*omega)
epsilonLossFit = polarizationLoss + conductionLoss
```

联合拟合 ε′、ε″，ε∞、Δεₖ、Aₗ、σ 约束为非负，τ、共振频率和阻尼为正。每个通道以自身 RMS 归一化；为避免零损耗导致除零，尺度下限为两个通道最大 RMS 的 10⁻⁶，整体最小尺度为 10⁻¹²。目标为两通道归一化残差平方的平均值。Lorentz 参数导出为共振频率 `resonanceGHz`、强度 `deltaEpsilon`（即 A）及无量纲 `dampingRatio = gamma/omega0`。

弛豫频率 fᵣ = 1/(2πτ) 在 [fmin/100, fmax×100] 内搜索。Lorentz 共振频率在 [fmin/2, fmax×2] 内搜索，γ/ω₀ 在 [0.06, 4] 内搜索。固定非线性参数时，ε∞、Δεₖ、Aₗ和电导项幅度用非负线性最小二乘求解；对频率与阻尼的 log₁₀ 值用 fmin 的 Nelder–Mead 求最小值。纯 Debye 1 项使用 10 个确定性初值，2–3 项使用 14 个初值；含共振时使用 24 个初值，以损耗局部峰及频段内分布的频率作为起点。报告其中残差最小解。此有界搜索不保证找到全局最小值。

超过 320 个频点时，按升序频点等索引抽样参与优化，以限制浏览器计算量；全部原始频点用于最终预测、RMSE、R²、带内比例及 CSV/TXT 导出。多个初值之间通过事件循环让出执行，可取消。输入变化后废弃旧结果。

模型与观测的残差单独保留。不会为了满足 εc″ + εp″ = εmeas″ 而把残差强行分配给某个机制。Cole–Cole 图上的模型曲线包含电导项，不等同于去电导后的理想 Debye 半圆。

### 自动选型

非负 Debye 叠加的实部随频率单调下降，因此无法描述实部的明显回升。Lorentz 项可同时描述共振前后的实部色散及虚部损耗峰；它仍是有效响应模型，不能据此直接判定材料的微观机制。

选择“自动选型（Debye / 共振）”时，比较 1、2、3 项 Debye，以及 1 项 Debye + 1、2、3 项 Lorentz，不包含 Cole–Cole。若一项 Debye 的两通道合并归一化 RMSE 小于 0.003（0.3%），优先保留简单模型。否则，至少 30 个频点时以每 5 个中的第 3 个作为交错留出点，在其余点上训练；训练点仍遵循 320 点拟合上限。

复杂模型只有同时满足训练 AICc 降低超过 6，且留出归一化均方误差降低超过 5%，才替代当前较简单模型。AICc = N ln(MSE) + 2k + 2k(k+1)/(N−k−1)，N 为参与训练的实部和虚部观测数之和，k = 2 + 2×Debye项数 + 3×Lorentz项数。最终用选中的项数在完整测量数据上重新拟合，仍保留每个模型的训练误差、留出误差、AICc 和选择结果。

频点少于 30 时不留出，使用训练误差并提示验证有限；参数量较大的候选在频点不足时跳过。交错留出不等于独立实验验证，光滑谱相邻点往往相关；这里的 AICc 和阈值是软件选型规则，不是严格的物理模型证据。训练/留出结果不应作为统计置信区间。

手动模式仍可选择原来的 Debye 项数，或共振项数，便于比较。自动结果还报告全频点的一项 Debye 基准 RMSE 与改进幅度。原始谱不做平滑、改写或残差扣除。

## 方法二：给定实测电导率

```text
conductionLoss = sigma/(2*pi*f_Hz*epsilon0)
polarizationLoss = epsilonLossMeasured - conductionLoss
```

此路径不拟合 ε′，不推断 ε∞ 或 τ。若扣除后出现负极化损耗，保留负数，提示检查 σ、单位、符号及其频率依赖性，相关贡献比例留空。给定 σ 模式的损耗残差为零仅因代数相减，不代表模型已被验证；模型实部和模型总损耗列留空。

实测直流电导率也不一定适用于 GHz 频段；使用本方法仍假定 σ 在测量频段内恒定。

## 图形和贡献比例

- Cole–Cole 图：横轴 ε′，纵轴 ε″。正方形绘图区，两个轴等单位像素比例，按频率着色；不平滑、裁剪或强制拟合实测半圆。
- 三维图：X = 频率 GHz；Y = 极化损耗 εp″；Z = 传导损耗 εc″。三边等长的立方体框，可旋转、缩放和显示三个平面投影。
- 三维颜色：εc″/(εc″+εp″)，固定范围 0–1。负分量或总损耗为零时比例无定义，数据列留空，图形按色标起点显示该点，不把它作为有效的 0% 结论。
- 带内传导比例 = ∫εc″df / ∫(εc″+εp″)df，在实际测量频段内按线性频率做梯形积分。它不是逐点百分比的算术平均，也不是某种入射谱加权的吸收率。
- 三维轨迹超过 2400 个频点时仅抽样显示；计算和导出仍包含全部原始频点。二维诊断图包含完整频点。

## 诊断边界

有限频带通常无法唯一分离传导与极化尾部。特别是带外的慢弛豫，其高频损耗尾部也可能近似 1/f。拟合 σ 必须解释为所选模型和当前频段内的有效值，不能当作独立实验测得的 σdc。

平台报告 ε′、ε″的 RMSE 和 R²；常量通道 R² 无定义。对带外弛豫峰或共振项、接近搜索边界的共振参数、较大归一化 RMSE、接近零强度的项、相近误差解中明显不同的 σ 给出提示。相近解的 σ 范围只是初值敏感性诊断，不是统计置信区间。高 R² 本身不证明分解唯一或机制正确。特别是带外、边界上的共振项可能充当有限频段内的背景色散，不能报告为已测得的共振峰。

这些有限项模型仍可能不足以描述非对称弛豫分布、电导率色散、电极效应或有源响应。被动模型拒绝负 ε″；纯 Debye 和 Cole–Cole 还要求 ε′非负，Lorentz 模型允许被动共振附近的负实部。选择更多极化项并不自动带来更可信的物理解释；应比较残差与独立电导测量，并根据材料选择模型。

## Origin 数据导出

CSV 使用逗号分隔，TXT 使用制表符，均为 UTF-8 BOM、CRLF 换行，首行只有列名，后续行均为数值或空值。前三列可以在 Origin 中依次指定为 X、Y、Z，不需要重排：

| 列 | 含义 |
| --- | --- |
| Frequency_GHz_X | 测量频率 GHz，三维 X |
| Polarization_loss_Y | εp″，三维 Y |
| Conduction_loss_Z | εc″，三维 Z |
| Epsilon_real_measured | 实测 ε′ |
| Epsilon_loss_measured | 实测 ε″，已按虚部约定转换 |
| Epsilon_real_model | 模型 ε′；给定 σ 模式为空 |
| Epsilon_loss_model | 模型总 ε″；给定 σ 模式为空 |
| Residual_real_measured_minus_model | ε′残差；给定 σ 模式为空 |
| Residual_loss_measured_minus_model | ε″残差；给定 σ 模式按相减定义为 0 |
| Conduction_fraction | 传导比例，0–1；无定义时为空 |
| Polarization_fraction | 极化比例，0–1；无定义时为空 |
| Sigma_S_per_m | 本次给定或拟合的 σ，S/m |
| Frequency_Hz | 频率 Hz |
| Debye_polarization_loss | Debye 弛豫贡献；给定 σ 模式为空 |
| Lorentz_polarization_loss | Lorentz 共振贡献；纯 Debye 为 0，给定 σ 模式为空 |
| Cole_Cole_polarization_loss | Cole–Cole 展宽贡献；其他拟合模型为 0，给定 σ 模式为空 |

独立 JSON 导出保存模型及公式、参数、诊断、自动选型记录、频率采样量、虚部约定、列顺序、参考文献和数据源文件名。它与 CSV/TXT 配套保存；CSV/TXT 不加入会干扰 Origin 解析的文本注释。原有 13 列及前三列 XYZ 顺序保持一致，v3 在末尾追加两列极化细分，v4 再追加 Cole–Cole 分量为第 16 列。Cole–Cole 图的 CSV/TXT 另有 ε′、ε″、频率 GHz 三列，与损耗分解的导出相互独立。

## 文献依据

1. Cole, K. S.; Cole, R. H. Dispersion and Absorption in Dielectrics I. Alternating Current Characteristics. *The Journal of Chemical Physics* **9**, 341–351 (1941). DOI: [10.1063/1.1750906](https://doi.org/10.1063/1.1750906). Cole–Cole 展宽模型依据，本版实现 α 约定下的 1–3 项响应及电导项。书目信息经 Crossref 核对。
2. Cheng, S.; Zhou, Q.; Sheng, D.; Dong, W.; Dou, J.; Huang, Y.; Cao, R.; Xie, A.; Fischer, R. A.; Mukherjee, S.; Li, W. Cu─X Bonds Regulated Conduction and Polarization Loss in Conductive Metal-Organic Framework Under Electromagnetic Field. *Advanced Science* **12**, e08379 (2025). DOI: [10.1002/advs.202508379](https://doi.org/10.1002/advs.202508379). 公式 5–7 给出 Debye 极化与电导项，并采用非线性最小二乘分解。公开全文：[PMC12412561](https://pmc.ncbi.nlm.nih.gov/articles/PMC12412561/)，本次核对了 Europe PMC 官方全文 XML。
3. Meep 官方文档：[Materials / Material Dispersion](https://meep.readthedocs.io/en/latest/Materials/#material-dispersion)，核对 Lorentz 振子响应与极化微分方程。本平台采用 ε* = ε′ − jε″，因此相对该文档的时谐约定调整虚部符号，并使用独立加性的 SI 电导项 −jσ/(ε₀ω)；没有照搬 Meep 的电导参数定义。

本平台的采样上限、求解实现、多初值策略与诊断阈值是软件实现选择，不声称复现文献中的具体样品结果。
