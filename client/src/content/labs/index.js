import labVlanTrunkRoas from './lab-vlan-trunk-roas.js';
import labStpEtherchannel from './lab-stp-etherchannel.js';
import labOspfMultiarea from './lab-ospf-multiarea.js';
import labEigrpBasic from './lab-eigrp-basic.js';
import labHsrpGateway from './lab-hsrp-gateway.js';
import labAclNat from './lab-acl-nat.js';
import labTshootOspf from './lab-tshoot-ospf.js';
import labTshootEigrp from './lab-tshoot-eigrp.js';
import labBgpEbgpIbgp from './lab-bgp-ebgp-ibgp.js';
import labBgpPathControl from './lab-bgp-path-control.js';
import labRedistribution from './lab-redistribution.js';
import labVrfLite from './lab-vrf-lite.js';
import labSecplusHardening from './lab-secplus-hardening.js';
import labSecplusDmzAcl from './lab-secplus-dmz-acl.js';
import labSecplusSegmentation from './lab-secplus-segmentation.js';
import labSecplusLoggingSecops from './lab-secplus-logging-secops.js';
import labSecplusIrContainment from './lab-secplus-ir-containment.js';

export const labs = [
  labVlanTrunkRoas,
  labStpEtherchannel,
  labOspfMultiarea,
  labEigrpBasic,
  labHsrpGateway,
  labAclNat,
  labTshootOspf,
  labTshootEigrp,
  labBgpEbgpIbgp,
  labBgpPathControl,
  labRedistribution,
  labVrfLite,
  labSecplusHardening,
  labSecplusDmzAcl,
  labSecplusSegmentation,
  labSecplusLoggingSecops,
  labSecplusIrContainment,
];

export default labs;
