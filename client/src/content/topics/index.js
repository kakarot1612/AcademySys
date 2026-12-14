import encorTopics from './encor/index.js';
import enarsiTopics from './enarsi/index.js';
import secplusTopics from './secplus/index.js';

export const exams = [
  {
    id: 'ENCOR',
    label: 'ENCOR',
    vendor: 'Cisco',
    code: '350-401',
    title: 'Implementing and Operating Cisco Enterprise Network Core Technologies',
    shortDesc: 'Chứng chỉ lõi CCNP Enterprise: kiến trúc, ảo hóa, hạ tầng L2/L3, wireless, assurance, bảo mật và tự động hóa.',
    domains: [
      { name: 'Architecture', weight: 15 },
      { name: 'Virtualization', weight: 10 },
      { name: 'Infrastructure', weight: 30 },
      { name: 'Network Assurance', weight: 10 },
      { name: 'Security', weight: 20 },
      { name: 'Automation', weight: 15 },
    ],
  },
  {
    id: 'ENARSI',
    label: 'ENARSI',
    vendor: 'Cisco',
    code: '300-410',
    title: 'Implementing Cisco Enterprise Advanced Routing and Services',
    shortDesc: 'Chuyên sâu định tuyến nâng cao & troubleshooting: EIGRP, OSPF, BGP, Redistribution, Route Control, VRF, DMVPN, IPv6, Security & Services.',
    domains: [
      { name: 'Layer 3 Technologies', weight: 35 },
      { name: 'VPN Technologies', weight: 20 },
      { name: 'Infrastructure Security', weight: 20 },
      { name: 'Infrastructure Services', weight: 25 },
    ],
  },
  {
    id: 'SECPLUS',
    label: 'Security+',
    vendor: 'CompTIA',
    code: 'SY0-701',
    title: 'CompTIA Security+ (SY0-701)',
    shortDesc: 'Nền tảng an toàn thông tin toàn diện: khái niệm bảo mật, mật mã/PKI, mối đe dọa & lỗ hổng, kiến trúc mạng bảo mật, SecOps, IAM, ứng cứu sự cố và GRC.',
    domains: [
      { name: 'General Security Concepts', weight: 12 },
      { name: 'Threats, Vulnerabilities, and Mitigations', weight: 22 },
      { name: 'Security Architecture', weight: 18 },
      { name: 'Security Operations', weight: 28 },
      { name: 'Security Program Management and Oversight', weight: 20 },
    ],
  },
];

export const topics = [...encorTopics, ...enarsiTopics, ...secplusTopics];

export function getTopic(id) {
  return topics.find((t) => t.id === id) || null;
}

export function getTopicsByExam(examId) {
  return topics.filter((t) => t.exam === examId).sort((a, b) => a.order - b.order);
}

export function examBadgeClass(examId) {
  if (examId === 'ENARSI') return 'badge-enarsi';
  if (examId === 'SECPLUS') return 'badge-secplus';
  return 'badge-encor';
}

export function examLabel(examId) {
  if (examId === 'SECPLUS') return 'Security+';
  return examId;
}
