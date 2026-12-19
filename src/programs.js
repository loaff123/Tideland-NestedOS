// Tide register programs. The same format runs boot, compilation and ordinary tasks.
export const compiler = `# Source -> instructions. The seed assembler boots this file once.
lines rows $source
set i 0
next:
get line $rows $i
eq done $line null
if $done end
lex tokens $line
get opcode $tokens 0
# Add aliases here, e.g. alias tokens plus add
emit $tokens
add i $i 1
jmp next
end:
halt`

export const kernel = `# Tide / kernel. One pass through the process table.
boot:
load wm /System/window.td
loop:
next pid
status state $pid
eq sleep $state sleep
if $sleep timer
eq blocked $state recv
if $blocked inbox
eq ready $state ready
if $ready dispatch
jmp skip
timer:
clock now
wake deadline $pid
lt waiting $now $deadline
if $waiting skip
resume $pid
jmp dispatch
inbox:
queued n $pid
unless $n skip
resume $pid
dispatch:
set slice 480
# Round robin. Insert here for a weighted slice:
# eq hot $name A
# unless $hot normal
# set slice 48
normal:
run $pid $slice
skip:
jmp loop
# Interrupt vectors. $a $b $c are copied arguments.
sys.time:
clock t
ret $t
sys.self:
ret $caller
sys.wait:
sleep $a
ret true
sys.start:
load child $a
ret $child
sys.end:
kill result $a
ret $result
sys.send:
# e.g. cat b prefix- $b
enqueue ok $a $b
ret $ok
sys.recv:
dequeue msg
ret $msg
sys.read:
disk value $a
ret $value
sys.write:
# e.g. cat b saved- $b
store ok $a $b
ret $ok
sys.list:
directory entries $a
ret $entries
sys.remove:
unlink result $a
ret $result
sys.display:
submit $a $b $c
ret true
sys.sensor:
sense values
ret $values
sys.control:
actuate $a $b $c $d
ret true
sys.input:
route result $a
ret $result
sys.service:
device result $a $b $c
ret $result`

export const wm = `# Topmost first. Raw input contains rectangles in viewport coordinates.
loop:
sys e recv
get hits $e hits
set i 0
test:
get hit $hits $i
unless $hit loop
get role $hit role
# To block a control: eq block $role desktop-icon
# if $block loop
inside ok $hit $e
if $ok choose
add i $i 1
jmp test
choose:
put $e hit $hit
put $e raise true
sys accepted input $e
jmp loop`
export const controller = `loop:
sys m sensor
unless $m idle
fields $m
calc thrust 1 + 0.32 * ( $ty - $y ) - 0.34 * $vy + 0.5 * ( $pitch * $pitch + $roll * $roll )
calc nose 3.4 * ( $tx - $x ) - 6.2 * $vx - 59 * $pitch - 11 * $dp
calc bank 3.4 * ( $tz - $z ) - 6.2 * $vz - 59 * $roll - 11 * $dr
calc turn 5 * ( $th - $yaw ) - 3 * $dy
sys ok control $thrust $nose $bank $turn
idle:
sys ok wait 0.018
jmp loop`
export const demos = {
  '/System/compiler.td': compiler,
  '/System/window.td': wm,
  '/System/control.td': controller,
  '/Demo/spin.td': `set count 0
loop:
add count $count 1
jmp loop`,
  '/Demo/sum.td': `set i 1
set sum 0
loop:
add sum $sum $i
add i $i 1
lt again $i 101
if $again loop
print $sum
halt`,
  '/Demo/receive.td': `sys id self
print $id
loop:
sys message recv
print $message
jmp loop`,
  '/Demo/send.td': `# Set the destination to the receiver PID
set dest 2
sys result send $dest "你好，潮汐"
print $result
halt`,
  '/Demo/scene.td': `sys ok display scene /Demo/24.scene 4.5
sys hold wait 60
halt`,
  '/Demo/draw.td': `set x 0
loop:
sys ok display circle $x
add x $x 2
mod x $x 300
sys ok wait 0.05
jmp loop`,
}
