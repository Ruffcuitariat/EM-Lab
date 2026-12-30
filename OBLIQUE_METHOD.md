# 斜入射反射损耗：模型、推导与核对依据

适用于电磁参数计算平台 EM-Lab。

## 适用条件与约定

自由空间入射，单层均匀、各向同性、局域线性材料，背面为理想导体 PEC。材料及背板横向无限大，忽略边缘散射和粗糙度，不考虑多层、各向异性、双各向异性或交叉偏振。导入的标量 εr、μr 被假设可以用于不同入射角；同轴反演参数是否满足这个假设，仍取决于材料和测量质量。

采用时间因子 exp(+jωt)，空间传播 exp(−jkz)，因此普通被动材料写为 εr=ε′−jε″、μr=μ′−jμ″。θ 是自由空间入射方向与材料**表面法线**的夹角，输入范围 0–89.9°。不取精确 90°，因为掠入射时法向入射功率为零、TE/TM 参考阻抗分别趋于无穷/零。

TE：电场垂直入射面；TM：磁场垂直入射面。d 是沿表面法线测得的物理厚度，不是斜向路径长度。

## 从边界条件到 PEC 背板公式

设材料占据 0≤z≤d，PEC 位于 z=d，切向波数守恒：

```
ω = 2πf
k0 = ω/c
kx = k0 sinθ
q² = εr μr − sin²θ
kz = k0 q
```

由频域 Maxwell 方程及平面波的切向 E/H 关系，材料内及自由空间的切向波阻抗为：

```
Z1,TE = ωμ0μr/kz = Z0 μr/q
Z1,TM = kz/(ωε0εr) = Z0 q/εr
Z0,TE = Z0/cosθ
Z0,TM = Z0 cosθ
```

自由空间与材料内的角度因子都必须保留。不能仅将正入射结果乘 cosθ，也不能只把 d 改为 d/cosθ。

用材料内向前、向后传播的切向电场振幅 E+、E− 表示：

```
Et(z) = E+ exp(−jkz z) + E− exp(+jkz z)
Ht(z) = [E+ exp(−jkz z) − E− exp(+jkz z)] / Z1,p
```

这里为两种偏振分别选择使向前功率为正的切向 H 方向。PEC 条件 Et(d)=0，给出 E−/E+=−exp(−2jkz d)，从而表面输入阻抗为：

```
Zin,p = Z1,p [1 − exp(−2jkz d)] / [1 + exp(−2jkz d)]
      = Z1,p tanh(jkz d)
p = TE 或 TM
```

上式直接对复 kz 成立，无需使用有损材料中含糊的实“折射角”。在自由空间表面匹配切向 E、H：

```
zp = Zin,p / Z0,p
Γp = (zp − 1) / (zp + 1)
RLp = 20 log10 |Γp|
Rp = |Γp|²
Ap = 1 − Rp       (PEC: Tp = 0)
```

本平台输出 Γ 为**切向电场反射系数**。某些教材用随传播方向改变的 TM 电场基矢定义幅值反射系数，可能与本定义相差负号；R、A、RL 一致。

两种偏振在 θ=0° 时共同退化为：

```
Zin/Z0 = sqrt(μr/εr) tanh(jk0 d sqrt(εr μr))
```

非偏振的功率平均应为 `(R_TE+R_TM)/2` 后再取 `10log10`，不能直接平均两种 RL 的 dB 数；平台分别报告 TE、TM，没有混合偏振平均。

## 数值实现与光速

实现为 `physics.js` 的 `EM.oblique(m,d,angle,polarization,c)`，频率输入 GHz，厚度 mm；内部先换算 SI 单位并计算 `k0=2π f_Hz/c`、`phase=k0 d_m`。z 已除以对应的自由空间 TE/TM 阻抗，因此是无量纲量。

普通正参数被动材料的 q 取 Im(q)≤0 的传播平方根；由于 q 的变号同时使波阻抗与 tanh 变号，完整 PEC 输入阻抗对 q→−q 不变。q 接近零时用 `tanh(j a q)/q→j a` 的级数计算 TE 极限，避免零除。大衰减由稳定 tanh 实现处理。

全局光速可选 c=300000000 m/s 或 c=299792458 m/s。两个选项只改变 c 的数值，均使用本文推导的传输线模型。内部先将频率从 GHz 转为 Hz、厚度从 mm 转为 m，再由 k0=2πf/c 计算传播项，不使用预先写死的小数相位系数。

`EM.atThickness` 与 `EM.atIncidence` 都调用 `EM.oblique`；0° 时 TE/TM 共用同一表达式。RL、归一化输入阻抗、Smith 图的 Γ 由同一次求解返回，没有两套传播系数。衰减常数、自由空间波长、λ0/4 和辅助匹配厚度都使用同一个全局 c。Z0 作为自由空间参考阻抗固定为 376.7303135 Ω。

CSV/TXT 保存 c、由 2π×10⁶/c 动态计算的 GHz/mm 单位换算系数及 `standard-transmission-line` 模型标记。导出该换算系数仅为说明单位，不作为独立拟合参数。

RL 最低数值限于 −300 dB 的对数显示下限；这不是实验动态范围。R、A 不人为裁零，负损耗数据可能产生 A<0，保留以便检查。非有限输出在表格中留空。EAB 仍按当前阈值取最大连续频段、边界线性插值，仅限输入频率范围。

## 已核对的公开教学文档

以下文档由 Steven W. Ellingson（Virginia Tech，Virginia Tech Libraries Open Education Initiative）编写，LibreTexts 托管。下列章节提供边界条件与传输线方程依据。页面许可为 CC BY-SA 4.0；平台没有复制教材图像、长段正文或代码。

1. **Electromagnetics II, §5.6: Plane Waves at Oblique Incidence on a Planar Boundary — TE Case.**
   [TE 章节](https://phys.libretexts.org/Bookshelves/Electricity_and_Magnetism/Electromagnetics_II_(Ellingson)/05%3A_Wave_Reflection_and_Transmission/5.06%3A_Plane_Waves_at_Oblique_Incidence_on_a_Planar_Boundary-_TE_Case)
   推导切向 E/H 连续、相位匹配、反射定律和 TE Fresnel 系数。其最终式 `Γ_TE=(η2 cosθi−η1 cosθt)/(η2 cosθi+η1 cosθt)` 对应切向阻抗 η/cosθ。
2. **Electromagnetics II, §5.7: Plane Waves at Oblique Incidence on a Planar Boundary — TM Case.**
   [TM 章节](https://phys.libretexts.org/Bookshelves/Electricity_and_Magnetism/Electromagnetics_II_(Ellingson)/05%3A_Wave_Reflection_and_Transmission/5.07%3A_Plane_Waves_at_Oblique_Incidence_on_a_Planar_Boundary-_TM_Case)
   给出 TM 边界条件与相应角度因子。本平台用切向电场作参考，注意上述 TM 基矢符号区别。
3. **Electromagnetics I, §3.15: Input Impedance of a Terminated Lossless Transmission Line.**
   [端接线输入阻抗](https://phys.libretexts.org/Bookshelves/Electricity_and_Magnetism/Electromagnetics_I_(Ellingson)/03%3A_Transmission_Lines/3.15%3A_Input_Impedance_of_a_Terminated_Lossless_Transmission_Line)
   给出 `Zin=Zc(ZL+jZc tanβd)/(Zc+jZL tanβd)`。取 ZL=0 即 PEC 短路，在无损极限得到 jZc tanβd。本文件再从前后行波及 PEC 边界直接推导复 kz 的 tanh 形式。

**支持范围说明：**前两章讨论半无限无损介质边界，第三章讨论无损端接线；它们不是直接研究本复合材料的论文。平台采用的“有损有限层＋PEC”公式由上述 Maxwell 边界关系与前后行波组合得到，推导已完整列出。可信度还依赖数值交叉验证及导入参数的物理适用性。

## 数值核验

两种光速均使用合成参数进行以下检查：

- θ=0° 时 TE=TM，并与标准正入射公式一致。
- 无损层与零厚度 PEC 的 |Γ|=1、RL=0 dB。
- 有损被动层的 R+A=1，A≥0（数值舍入容差内）。
- TE/TM 结果与独立的界面反射＋背板往返传播递推公式比较；涵盖多个角度、厚度、复 ε、μ、强衰减与倏逝条件。
- q=0 和接近零的截止条件有限、连续。
- 浏览器中角度输入/滑动同步、偏振切换、当前角度完整 CSV/TXT 输出与计算值相符。

## 导出

两种范围：当前角度/当前厚度，或当前角度/全部扫描厚度。CSV 使用逗号，TXT 使用制表符，UTF-8 BOM，可直接在 Origin 导入。每一行记录频率、厚度、角度、TE/TM RL、归一化输入阻抗、复 Γ、功率反射率/吸收率及实际 c。文件名包括角度，两种偏振同时导出，以免将图中选择的 TE/TM 混淆。
