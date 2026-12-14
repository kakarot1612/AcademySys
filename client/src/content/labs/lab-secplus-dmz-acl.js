export default {
  id: 'lab-secplus-dmz-acl',
  exam: 'SECPLUS',
  topicId: 'secplus-network-arch',
  title: 'Kiến trúc DMZ & Firewall Extended ACL',
  difficulty: 'intermediate',
  minutes: 30,
  kind: 'config',
  description: `## Bối cảnh
Hệ thống mạng công ty gồm 3 vùng bảo mật (Security Zones) kết nối qua tường lửa biên **FW1**:
- **Inside (LAN)**: \`192.168.10.0/24\` — máy nhân viên **Inside-PC** (\`192.168.10.10\`) nối cổng \`Gi0/0\` của **FW1**.
- **DMZ (Screened Subnet)**: \`172.16.50.0/24\` — máy chủ web **DMZ-Web** (\`172.16.50.10\`) nối cổng \`Gi0/1\` của **FW1**.
- **Outside (Internet)**: \`203.0.113.0/24\` — router **Internet** (\`203.0.113.2\`) nối cổng \`Gi0/2\` của **FW1**.

Hiện tại định tuyến đã thông suốt nhưng chưa có ACL bảo vệ, khiến lưu lượng từ **Internet** có thể truy cập thẳng vào mạng nội bộ **Inside**!

## Yêu cầu
1. Tạo **Extended ACL** tên \`OUTSIDE_IN\` trên **FW1**:
   - Cho phép (\`permit\`) lưu lượng IP từ mạng \`203.0.113.0/24\` tới máy chủ **DMZ-Web** (\`host 172.16.50.10\`).
   - Chặn (\`deny\`) lưu lượng IP từ mạng \`203.0.113.0/24\` tới mạng nội bộ **Inside** (\`192.168.10.0/24\`).
2. Áp dụng ACL \`OUTSIDE_IN\` theo chiều \`in\` trên cổng hướng ra Internet \`GigabitEthernet0/2\` của **FW1**.
3. Xác minh chính sách DMZ: **Internet** ping được **DMZ-Web** (\`172.16.50.10\`), **Internet** KHÔNG thể ping **Inside-PC** (\`192.168.10.10\`), và **Inside-PC** vẫn ping được **DMZ-Web** (\`172.16.50.10\`).`,
  topology: {
    nodes: [
      { id: 'Inside-PC', type: 'pc', x: 90, y: 165 },
      { id: 'FW1', type: 'router', x: 300, y: 165 },
      { id: 'DMZ-Web', type: 'pc', x: 300, y: 45 },
      { id: 'Internet', type: 'router', x: 510, y: 165 },
    ],
    links: [
      { a: 'Inside-PC', ai: 'GigabitEthernet0/0', b: 'FW1', bi: 'GigabitEthernet0/0' },
      { a: 'DMZ-Web', ai: 'GigabitEthernet0/0', b: 'FW1', bi: 'GigabitEthernet0/1' },
      { a: 'FW1', ai: 'GigabitEthernet0/2', b: 'Internet', bi: 'GigabitEthernet0/0' },
    ],
    notes: [
      { x: 90, y: 225, text: 'Inside: 192.168.10.10/24' },
      { x: 420, y: 45, text: 'DMZ: 172.16.50.10/24' },
      { x: 510, y: 225, text: 'Outside: 203.0.113.2/24' },
    ],
  },
  initialConfig: {
    'Inside-PC': `hostname Inside-PC
!
no ip routing
ip default-gateway 192.168.10.1
!
interface GigabitEthernet0/0
 ip address 192.168.10.10 255.255.255.0
 no shutdown
!`,
    'DMZ-Web': `hostname DMZ-Web
!
no ip routing
ip default-gateway 172.16.50.1
!
interface GigabitEthernet0/0
 ip address 172.16.50.10 255.255.255.0
 no shutdown
!`,
    FW1: `hostname FW1
!
interface GigabitEthernet0/0
 ip address 192.168.10.1 255.255.255.0
 no shutdown
!
interface GigabitEthernet0/1
 ip address 172.16.50.1 255.255.255.0
 no shutdown
!
interface GigabitEthernet0/2
 ip address 203.0.113.1 255.255.255.0
 no shutdown
!`,
    Internet: `hostname Internet
!
interface GigabitEthernet0/0
 ip address 203.0.113.2 255.255.255.0
 no shutdown
!
ip route 172.16.50.0 255.255.255.0 203.0.113.1
ip route 192.168.10.0 255.255.255.0 203.0.113.1
!`,
  },
  tasks: [
    {
      id: 't1',
      text: 'Tạo Extended ACL `OUTSIDE_IN` trên **FW1** cho phép `203.0.113.0/24` tới `host 172.16.50.10` và chặn `203.0.113.0/24` tới `192.168.10.0/24`.',
      checks: [
        { type: 'config', device: 'FW1', line: 'ip access-list extended OUTSIDE_IN' },
        { type: 'config', device: 'FW1', section: 'ip access-list extended OUTSIDE_IN', line: '/^permit (ip|icmp) 203\\.0\\.113\\.0 0\\.0\\.0\\.255 host 172\\.16\\.50\\.10$/' },
        { type: 'config', device: 'FW1', section: 'ip access-list extended OUTSIDE_IN', line: '/^deny (ip|icmp) 203\\.0\\.113\\.0 0\\.0\\.0\\.255 192\\.168\\.10\\.0 0\\.0\\.0\\.255$/' },
      ],
      hint: 'Trên FW1 gõ `ip access-list extended OUTSIDE_IN`, thêm `permit ip 203.0.113.0 0.0.0.255 host 172.16.50.10` và `deny ip 203.0.113.0 0.0.0.255 192.168.10.0 0.0.0.255`.',
    },
    {
      id: 't2',
      text: 'Áp dụng ACL `OUTSIDE_IN` chiều `in` lên cổng `GigabitEthernet0/2` của **FW1**.',
      checks: [
        { type: 'config', device: 'FW1', section: 'interface GigabitEthernet0/2', line: 'ip access-group OUTSIDE_IN in' },
      ],
      hint: 'Vào `interface GigabitEthernet0/2` trên FW1 và gõ `ip access-group OUTSIDE_IN in`.',
    },
    {
      id: 't3',
      text: 'Xác minh chính sách DMZ: **Internet** ping được `172.16.50.10`, **Internet** KHÔNG thể ping `192.168.10.10`, và **Inside-PC** ping được `172.16.50.10`.',
      checks: [
        { type: 'ping', device: 'Internet', target: '172.16.50.10', expect: true },
        { type: 'ping', device: 'Internet', target: '192.168.10.10', expect: false },
        { type: 'ping', device: 'Inside-PC', target: '172.16.50.10', expect: true },
      ],
      hint: 'Dùng `show access-lists` trên FW1 và thử `ping 172.16.50.10`, `ping 192.168.10.10` từ router Internet.',
    },
  ],
  solution: {
    FW1: `ip access-list extended OUTSIDE_IN
 permit ip 203.0.113.0 0.0.0.255 host 172.16.50.10
 deny ip 203.0.113.0 0.0.0.255 192.168.10.0 0.0.0.255
!
interface GigabitEthernet0/2
 ip access-group OUTSIDE_IN in
!`,
  },
};
