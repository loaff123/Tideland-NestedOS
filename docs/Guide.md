# Tideland · From the root to level four

Switch languages on the right of the root taskbar. Count outer as level one. Click New system on its taskbar, then repeat on the two new desktops. Check the ID at the right of each taskbar. Use the root taskbar again to start a sibling. IDs count creations, while depth follows the parent chain.

Double-click an icon or search in Start. Drag the title bar to a side to snap, or to the top to maximize. Double-click it to restore. Drag a border to resize. A taskbar button hides or recalls its window. Select a child by name in its parent’s system tree to bring it forward.

Settings control name, wallpaper, accent and scale. Root widgets include a calendar, timer, stopwatch, notes and clipboard history. Save your note after editing. Timer alerts go to notifications even when Do Not Disturb hides popups. On Windows, type a URL and press Enter in the browser. External sites run in a separate Chromium session, subject to site and network policies. The web preview omits the embedded browser.

## Connect a level-three chart

1. Open /Demo/sample-en.sheet in the root file manager. Enter =SUM(D2:D4) in E2 and press Enter. Expect 312. Drag to select cells. Ctrl+C copies calculated values, Ctrl+V pastes, Ctrl+Z / Ctrl+Y undo and redo, and Ctrl+S saves. A sheet spans A1:Z100. Formulas support arithmetic, parentheses, cell references and SUM over a range. #DIV/0!, #REF! and #CYCLE! flag division by zero, invalid references and cycles.

2. Open Charts at level three. Choose the open workbook, range A1:D4, labels A and values D. Row one supplies the headers. Connect and project to outer. Change root cell B2 from 24 to 30. D2 goes from 144 to 180 and E2 becomes 348. Both views update before saving. Switch the projection to a line chart, or enter B,D for two series and reconnect.

3. Pause level two and keep editing. The root queues complete recalculated ranges. On resume, the receiver forwards versions to the chart in order. Reconnect after changing the range or reopening a workbook. Disconnect keeps the last data. Workbooks are JSON text. The cells map stores raw values or formulas and styles stores formatting.

~~~
{"format":"tideland.sheet/1","cells":{"A1":"Item","B1":"Qty","A2":"Lens","B2":"=2*6"},"styles":{"B2":"bold"}}
~~~

## File copies and projections

Open /Documents at level four and arrange it beside the root file manager. Drag 24.scene from the root’s /Demo into the highlighted file list. Cancel if a name conflicts. Double-click the copy, project to outer and double-click the projected title bar. Projections carry display copies and return input messages. The app runs at level four. Each source has one projection. Closing that view leaves the source running.

Ctrl-click to select several files. Use Cut and Paste to move files within a system. Restore deleted files from Trash. Dragging between systems makes independent copies. Import and Export work with the project’s text files.

## Pause, restore and fork

Pause a child using the controls on the child window’s outer title bar, then step once. One base step is 1/30 second, multiplied by rates along the chain. Descendants paused separately stay paused. Resume skips elapsed wall time. Suspending just one process leaves its clock domain running. Restart reloads the kernel and resets execution while keeping the tree and files.

Take a snapshot from the parent and wait for the file in /Snapshots. Restore replaces the selected subtree. Fork assigns new IDs and rebinds internal windows. During playback, pause, save a snapshot, step a few times and restore. Compare frame time and process positions. The snapshot includes processes, pending work, messages, clocks, virtual files and app state. Outside projections stay with the original source. The root workbook keeps its current values. Reconnect a chart for a fresh range.

The root disk and settings use the current app profile or browser site storage. Before closing, take a root-level snapshot of each branch you want to keep. Export a .snap from the tree, then import it to the parent’s /Snapshots after relaunch and restore. Fork if IDs conflict. Exports include private text from the subtree. Review them before sharing.

## Change one scheduler and compare two children

Create two idle siblings. In Systems, pause each one, then click Run A/B once per child. This sets its budget to 1,550 per step and starts two copies of /Demo/spin.td. Step each child 20 times. Compare A and B counts, program counters (PC), the increase in kernel work and the remaining grant. The initial rotation position can vary.

Choose Kernel on the first child only. The parent editor opens /System/inner-1.kernel with that child’s ID. Keep set slice 480 and uncomment the following three lines before normal:. Save and restart the edited child. Pause it, run A/B and step 20 more times. A now gets at most 48 units per turn. B should pull ahead. The sibling keeps its kernel. Repair a broken kernel in its parent and restart.

~~~
eq hot $name A
unless $hot normal
set slice 48
~~~

## Write a Tide program

In a child editor choose New and set the path to /Documents/count.td. Paste, save and run. This program prints 55, waits half a virtual second, writes a file and draws a circle. Change 11 to 21 to get 210.

~~~
set i 1
set total 0
again:
add total $total $i
add i $i 1
lt more $i 11
if $more again
print $total
sys ok wait 0.5
sys written write /Documents/count.txt $total
sys shown display circle $total
halt
~~~

Use one space-separated instruction per line. Start comment lines with #. Write a register by name and read it with $. Double-quote text with spaces. Numbers, true, false and null are literals. Put each label on a separate line ending in a colon. Compute with add, sub, mul, div or mod. Join text with cat, compare with eq, lt or gt and branch with if, unless or jmp. Space out operators and parentheses in calc. Read fields with get and change records with put.

After sys write the destination register, service and arguments. Time is in seconds. Messages copy values to live local process IDs. recv waits on an empty queue. Run /Demo/receive.td, put the printed PID in the set dest line of /Demo/send.td, save and run the sender. This example sends to itself.

~~~
sys t time
sys pid self
sys sent send $pid "hello tide"
sys message recv
print $message
sys names list /Demo
sys text read /Demo/sum.td
sys job start /Demo/spin.td
sys ok end $job
halt
~~~

write takes an absolute path and content. remove deletes a path directly, bypassing Trash. display submits graphics. The flight controller uses sensor and control. A program reaches local resources through kernel services. Append these lines to the kernel in the parent, save and restart. Run sys n twice 42 and print $n on separate lines in a child program to see 84.

~~~
sys.twice:
mul result $a 2
ret $result
~~~

You can change sys.send and sys.write too. Insert these four lines before enqueue to alter only messages whose content is probe. For file writes, check the path in $a before store and use cat to change $b. Limit the change to a test path to protect system files.

~~~
eq probe $b probe
unless $probe normalSend
cat b delivered- $b
normalSend:
~~~

## Bootstrap the compiler and change input rules

Open /System/compiler.td locally. Insert alias tokens plus add before emit $tokens and choose Bootstrap. The installed compiler builds the edited source, which then compiles itself. Create another .td file, save these two lines and run it. The new plus instruction should give 42.

~~~
plus answer 31 11
print $answer
~~~

Take a snapshot first. Insert these lines after get role $hit role in /System/window.td. Save and restart from the parent. Desktop double-clicks will stop opening apps. Use the pinned file manager to undo the edit. Try replacing ascending with descending in /System/files.td, or changing set factor 1 to set factor 2 in /System/charts.td. Save and reopen the app to inspect the sort order or reconnect and compare chart values.

~~~
eq block $role desktop-icon
if $block loop
~~~

## Read the resource counters

The process manager shows the current grant, usage, kernel work, balance and unfinished work per process. The root starts with 16,000 units per step. A carrier already includes its child kernel and descendants. Avoid counting them twice. Process limits and ancestor grants cap the same pool. A faster clock adds no budget.

An ordinary instruction starts at one unit, plus one per full 96 estimated bytes of a string or object argument. Reads, compilation, recalculation, chart submissions and flight samples add size-based costs. Unfinished instructions carry their remaining cost forward. Memory and storage share ancestor limits. Strings count two bytes per UTF-16 code unit and graphics reserve space by resource size. Each process queues up to 2,048 messages. Check notifications and process errors, then close views or release files to free capacity.

These figures describe the simulator. The host implements VM primitives, conversion of raw input into control rectangles, window and app services, formula and flight calculations, drawing and web execution. Guest programs choose rules and service calls. Compilation and some app calculations run on the host before their logical costs are charged. Physical rendering, web execution and host RAM are outside the counters. Snapshots exclude web pages, graphics handles and physical mouse-button state.
