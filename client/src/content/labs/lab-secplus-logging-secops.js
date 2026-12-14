export default {
  id: 'lab-secplus-logging-secops',
  exam: 'SECPLUS',
  topicId: 'secplus-secops',
  title: 'Giám sát SecOps: Syslog, NTP & SNMP',
  difficulty: 'basic',
  minutes: 25,
  kind: 'config',
  description: `## Bối cảnh
Đội vận hành an ninh (SOC) vừa triển khai máy chủ giám sát tập trung **SIEM-Srv** (\`10.99.0.10/24\`) đóng vai trò đồng thời là **Syslog Collector**, **NTP Server** và **SNMP Manager**. Để phục vụ điều tra sự cố và tương quan log chính xác theo mốc thời gian, cả hai router **R1** và **R2** phải đồng bộ thời gian và đẩy log về **SIEM-Srv**.

## Yêu cầu
1. Cấu hình định tuyến (static route hoặc OSPF) để **R1** có route và ping thành công tới **SIEM-Srv** (\`10.99.0.10\`).
2. Cấu hình đồng bộ thời gian **NTP** (\`ntp server 10.99.0.10\`) và gửi log **Syslog** (\`logging host 10.99.0.10\`) trên cả **R1** và **R2**.
3. Cấu hình giám sát **SNMP** chỉ đọc với chuỗi community \`SECPLUS_RO\` (\`snmp-server community SECPLUS_RO ro\`) trên cả **R1** và **R2**.`,
  topology: {
    nodes: [
      { id: 'R1', type: 'router', x: 110, y: 150 },
      { id: 'R2', type: 'router', x: 300, y: 150 },
      { id: 'SIEM-Srv', type: 'pc', x: 490, y: 150 },
    ],
    links: [
      { a: 'R1', ai: 'GigabitEthernet0/0', b: 'R2', bi: 'GigabitEthernet0/0' },
      { a: 'R2', ai: 'GigabitEthernet0/1', b: 'SIEM-Srv', bi: 'GigabitEthernet0/0' },
    ],
    notes: [
      { x: 205, y: 105, text: '10.0.12.0/30' },
      { x: 395, y: 105, text: '10.99.0.0/24' },
      { x: 490, y: 210, text: 'SIEM / NTP / SNMP: 10.99.0.10' },
    ],
  },
  initialConfig: {
    R1: `hostname R1
!
interface GigabitEthernet0/0
 ip address 10.0.12.1 255.255.255.252
 no shutdown
!`,
    R2: `hostname R2
!
interface GigabitEthernet0/0
 ip address 10.0.12.2 255.255.255.252
 no shutdown
!
interface GigabitEthernet0/1
 ip address 10.99.0.1 255.255.255.0
 no shutdown
!`,
    'SIEM-Srv': `hostname SIEM-Srv
!
no ip routing
ip default-gateway 10.99.0.1
!
interface GigabitEthernet0/0
 ip address 10.99.0.10 255.255.255.0
 no shutdown
!`,
  },
  tasks: [
    {
      id: 't1',
      text: 'Cấu hình định tuyến (static route hoặc OSPF) để **R1** có route tới mạng `10.99.0.0/24` và ping thành công tới **SIEM-Srv** (`10.99.0.10`).',
      checks: [
        { type: 'route', device: 'R1', prefix: '10.99.0.0/24' },
        { type: 'ping', device: 'R1', target: '10.99.0.10', expect: true },
      ],
      hint: 'Trên R1 gõ `ip route 10.99.0.0 255.255.255.0 10.0.12.2` (hoặc cấu hình OSPF giữa R1 và R2), sau đó thử `ping 10.99.0.10`.',
    },
    {
      id: 't2',
      text: 'Cấu hình `ntp server 10.99.0.10` và `logging host 10.99.0.10` trên cả **R1** và **R2**.',
      checks: [
        { type: 'config', device: 'R1', line: 'ntp server 10.99.0.10' },
        { type: 'config', device: 'R2', line: 'ntp server 10.99.0.10' },
        { type: 'config', device: 'R1', line: '/^logging (host )?10\\.99\\.0\\.10$/' },
        { type: 'config', device: 'R2', line: '/^logging (host )?10\\.99\\.0\\.10$/' },
      ],
      hint: 'Trong global config của R1 và R2 gõ: `ntp server 10.99.0.10` và `logging host 10.99.0.10`.',
    },
    {
      id: 't3',
      text: 'Cấu hình **SNMP** read-only `snmp-server community SECPLUS_RO ro` trên cả **R1** và **R2**.',
      checks: [
        { type: 'config', device: 'R1', line: 'snmp-server community SECPLUS_RO ro' },
        { type: 'config', device: 'R2', line: 'snmp-server community SECPLUS_RO ro' },
      ],
      hint: 'Trong global config của R1 và R2 gõ: `snmp-server community SECPLUS_RO ro`.',
    },
  ],
  solution: {
    R1: `ip route 10.99.0.0 255.255.255.0 10.0.12.2
ntp server 10.99.0.10
logging host 10.99.0.10
snmp-server community SECPLUS_RO ro
!`,
    R2: `ntp server 10.99.0.10
logging host 10.99.0.10
snmp-server community SECPLUS_RO ro
!`,
  },
};
