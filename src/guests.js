// Application files installed on each virtual disk. Messages carry values only.
const simple = (app) => `sys ok display layout ${app}
loop:
sys e recv
sys ok service event $e
jmp loop`
const programs = {
  projection: `loop:
sys event recv
jmp loop`,
  ...Object.fromEntries(
    ['tasks', 'editor', 'systems', 'help', 'settings', 'console'].map((a) => [a, simple(a)]),
  ),
  files: `set order ascending
sys ok display layout files
sys ok display toolbar "open edit copy cut paste rename delete recover"
refresh:
sys path service path
sys names list $path
sys ok display files $names
loop:
sys e recv
sys ok service event $e
jmp refresh`,
  save: `sys ok write $path $text
sys done service saved $ok $path
halt`,
  receive: `loop:
sys packet recv
sys ok send $chart $packet
jmp loop`,
  charts: `set factor 1
sys ok display layout charts
sys ok display toolbar "source range label-column series connect disconnect type"
loop:
sys e recv
get type $e action
eq data $type packet
unless $data ui
get rows $e rows
get columns $e columns
set i 1
sys ok service axes $e
row:
get r $rows $i
unless $r show
set j 0
col:
get c $columns $j
eq end $c null
if $end next
get value $r $c
mul y $value $factor
sys ok service point $i $y
add j $j 1
jmp col
next:
add i $i 1
jmp row
show:
sys ok display chart $e
jmp loop
ui:
sys ok service event $e
jmp loop`,
  player: `sys ok display layout player
sys ok display toolbar "stop play pause step time loop rate"
loop:
sys e recv
get kind $e action
eq tick $kind tick
unless $tick ui
sys now time
sys clock service transport
fields $clock
sub elapsed $now $last
mul elapsed $elapsed $rate
unless $playing commit
add position $position $elapsed
commit:
sys t service time $now $position
eq idle $t null
if $idle loop
sys ok send $body $t
sys ok send $fx $t
jmp loop
ui:
sys ok service event $e
jmp loop`,
  body: `loop:
sys t recv
sys ok service integrate $t
sys ok display pose $t
jmp loop`,
  effects: `loop:
sys t recv
sys ok display particles $t
jmp loop`,
}
export const guests = Object.fromEntries(
  Object.entries(programs).map(([app, src]) => ['/System/' + app + '.td', src]),
)
