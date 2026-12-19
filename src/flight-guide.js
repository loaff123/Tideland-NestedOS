import { controller } from './programs.js'

export const flightGuide = `
<h2>飞行剧场 · 第 24 机组</h2>
<p>在任一子系统中双击 <code>/Demo/24.scene</code>。点播放观看 15 秒演出，或暂停后逐帧查看。默认每帧 1/30 秒，进度条和时间框都能跳转。演出镜头按文件中的取景点平滑转场，跟随机位随主体移动。自由镜头可拖动环绕，滚轮调整距离。点选机体能看到部件名和故障状态。</p>
<p>进入排演，先用风速 0、航向 0°、故障时刻 −1 启动。默认飞控会从 A 坪起飞，在航线上稳定机身，约 14.8 秒落到 42 米外的 B 坪。−1 表示禁用故障，输入 8 则在第 8 秒开始丧失旋翼升力。已发生的故障不可撤销，需重新排演。点地面会把相对机体的方位角送给飞控。</p>
<p>比较两次排演时，先保持风、航向、故障值相同。在离地后把祖先的承载上限降到 300，观察控制间隔和落点。再恢复正常拨付，试着把飞控的横滚反馈系数 59 改成 2，保存后重新开始。故障演出读取已有输入记录，少给预算时可见画面会滞后，撞击点仍由原记录决定。</p>
<h3>保存与续演</h3>
<p>排演记录在本层 <code>/Documents</code> 中以 .scene 保存。文件包含整套场景、初态约定和按发生顺序排列的 <code>events</code>。每个事件含秒数 <code>t</code>，可带风速 <code>wind</code>、航向 <code>heading</code>、故障时刻 <code>fault</code>，以及 <code>lift、pitch、roll、yaw</code> 四个控制值。没写入的量保持上次值。重开后定位到故障前再续演，可改变后半段的输入或飞控，另存新记录。若想连同程序执行位置、消息和桌面一起保留，请在父系统创建快照。</p>
<h3>改写场景</h3>
<p>用编辑器将下列 JSON 存为 <code>/Documents/红盒.scene</code>，从文件管理器双击打开。一个红盒在十秒内平移、旋转。把 <code>#ba3322</code> 改成 <code>#1167ab</code> 后重新打开可换色。文件只含数据。</p>
<pre>{
  "duration": 15, "fps": 30,
  "materials": {"red": {"color": "#ba3322"}},
  "nodes": [{
    "name": "盒子", "shape": "box", "m": "red",
    "p": [0,1,0], "size": [2,2,2],
    "keys": [[0,0,1,0,0,0,0], [10,1,1,0,0,1,0]]
  }],
  "lights": [{"p":[6,10,4], "color":"#fff8f0", "power":2}],
  "cameras": {"show": [[0,3,2,6,0,1,0]]}
}</pre>
<ul>
<li><code>nodes</code> 的 <code>children</code> 以父节点为原点。<code>p</code> 为 XYZ 位置，<code>r</code> 为三轴弧度，<code>keys</code> 各行依次写秒数、位置三值、转角三值。<code>box</code> 的尺寸是三边长度，<code>ball</code> 用三轴半径，<code>cylinder</code> 用上半径、下半径、高度、分段数。<code>shell.profile</code> 各行是横截面 X、中心 Y、纵半径、横半径。</li>
<li><code>m</code> 引用材质。<code>metalness</code> 和 <code>roughness</code> 范围为 0 至 1。机身曲面沿截面展开，<code>materials.skin.texture.ops</code> 的绘图命令给两侧蒙皮上色。<code>cameras.show</code> 每行依次给出时间、相机相对主体位置三值、观察点偏移三值。光源 <code>p</code> 表示太阳所在方向。</li>
<li><code>pads</code> 的两对 XZ 坐标启用飞行模型并标记起点和目标。<code>body</code> 跟随机体，<code>spin</code> 指定旋转轴序号及转速倍数，<code>fragment</code> 关联 <code>fragments</code> 的初始位置、冲量、角速度和碰撞半径。<code>ground.height</code> 控制地形起伏。<code>colliders</code> 的 <code>node、part</code> 从 0 开始索引可见的障碍几何。将塔台的 <code>p</code> 从 [26,0,-13] 改为 [19,0,0]，再播放原记录，机体会在故障前撞上塔台。</li>
</ul>
<h3>飞控接口</h3>
<p>编辑本层 <code>/System/control.td</code> 再开始排演。<code>sys m sensor</code> 得到最新完成采样，时间戳 <code>t</code> 用秒。<code>fields $m</code> 将数值展开为同名寄存器。位置 <code>x y z</code> 用米，Y 轴向上。<code>vx vy vz</code> 是速度，<code>pitch roll yaw</code> 是俯仰、横滚、偏航角，单位弧度。<code>dp dr dy</code> 是对应角速度，<code>tx ty tz th</code> 是当前目标位置和航向弧度，<code>rpm</code> 是归一化转速。另有 <code>wind heading fault</code> 三个外部输入，航向输入用度。</p>
<p><code>sys ok control</code> 依次写总距和三轴指令，总距限制在 0 到 2.05，水平满转时 1 抵消重力。俯仰与横滚指令限幅 ±14，偏航限幅 ±4。下方默认控制器以位置误差修正姿态，速度和角速度提供阻尼。只有该播放器启动的飞控实例能驱动它。</p>
<pre>${controller}</pre>
<h3>模拟边界</h3>
<p>时序进程按虚拟时钟取样，把同一时间送给飞行场景和环境特效。飞行场景按每秒 120 个子步积分，事件取最近子步。飞控错过的周期不会补发，先前指令持续生效。物理运算由系统服务完成，显示设备只用提交值绘制。共享的 WebGL 2 上下文把不同尺寸的画面复制到各自窗口，丢失后按场景数据重建。</p>
<p>本模型用于观察调度反馈。它简化了旋翼气动和角运动，碰撞按三角地面、障碍轮廓与机体近似包围体判断。草木和远山只作景观。残片独立弹跳并减速停稳，未求解逐片相互碰撞。烟火用有深度测试的粒子表现，不能用作实际飞行训练或事故分析。</p>
`
