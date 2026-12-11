import { EndpointId } from '@layerzerolabs/lz-definitions'
import { ExecutorOptionType } from '@layerzerolabs/lz-v2-utilities'
import { TwoWayConfig, generateConnectionsConfig } from '@layerzerolabs/metadata-tools'
import { OAppEnforcedOption } from '@layerzerolabs/toolbox-hardhat'

import type { OmniPointHardhat } from '@layerzerolabs/toolbox-hardhat'

/**
 * READ THIS BEFORE RUNNING `lz:oapp:wire` WITH THIS FILE.
 *
 * The live UB mesh was not configured from this repository. `deployments/` holds
 * test and mock contracts only (see `deployments/README.md`), so hardhat-deploy
 * resolves `UBOFTAdapter` and `UBOFT` to those test addresses, not to the
 * production ones. Wiring from here would configure the wrong contracts.
 *
 * The values below mirror the production configuration, read from the live
 * contracts on 2026-12-11 through
 * `EndpointV2.getConfig(oapp, lib, eid, 2)` at
 * 0x1a44076050125825900e736c501f859c50fE728c. They are here so this file stops
 * describing a mesh that does not exist. This is a record, not a deploy script.
 *
 * Production contracts (verified on-chain 2026-11-16, see `deployments/README.md`):
 *   Ethereum    UBOFTAdapter  0xaFc34e2eD3037D5d52209Ed27A93d6df46C07C35
 *   BNB Chain   UBOFT         0x40b8129B786D766267A7a118cF8C07E31CDB6Fde
 *   Base        UBOFT         0x51d9eEF6d49E2782f99D43F659d4f0cB493C28CC
 *
 * Only Ethereum uses an Adapter (lock and release against the canonical ledger).
 * BNB Chain and Base run the OFT itself (mint and burn).
 */
const ethContract: OmniPointHardhat = {
    eid: EndpointId.ETHEREUM_V2_MAINNET,
    contractName: 'UBOFTAdapter',
}
const bscContract: OmniPointHardhat = {
    eid: EndpointId.BSC_V2_MAINNET,
    contractName: 'UBOFT',
}
const baseContract: OmniPointHardhat = {
    eid: EndpointId.BASE_V2_MAINNET,
    contractName: 'UBOFT',
}

// Enforced executor options. The live value is the same on every lane for
// msgType 1: 0x00030100110100000000000000000000000000013880
// = TYPE_3 / executor / LZ_RECEIVE / gas 0x13880 (80000) / value 0.
const EVM_ENFORCED_OPTIONS: OAppEnforcedOption[] = [
    {
        msgType: 1,
        optionType: ExecutorOptionType.LZ_RECEIVE,
        gas: 80000,
        value: 0,
    },
]

// Every lane requires BOTH DVNs and has no optional DVNs and no threshold, so it
// is effectively 2-of-2. Verified on all six lanes on 2026-12-11:
//   LayerZero Labs  0x589dEDbD..236b (Ethereum), 0xfd6865c8..15f0 (BNB Chain),
//                   0x9e059a54..ac25 (Base)
//   Google          0xd56e4eAb..c7cc (the same address on all three chains)
//
// An earlier version of this file declared ONE required DVN and ONE block
// confirmation. The live mesh is stricter than that on both counts. Do not
// narrow it back: re-wiring from the old values would drop Google from the
// security stack.
//
// Confirmations are counted on the source chain, which is why the two numbers in
// a pathway differ wherever Base is one end.
const pathways: TwoWayConfig[] = [
    [
        ethContract, // Chain A
        bscContract, // Chain B
        [['LayerZero Labs', 'Google'], []], // [ requiredDVN[], [ optionalDVN[], threshold ] ]
        [15, 15], // [Ethereum -> BNB Chain, BNB Chain -> Ethereum]
        [EVM_ENFORCED_OPTIONS, EVM_ENFORCED_OPTIONS], // [Chain B enforcedOptions, Chain A enforcedOptions]
    ],
    [
        ethContract,
        baseContract,
        [['LayerZero Labs', 'Google'], []],
        [15, 10], // [Ethereum -> Base, Base -> Ethereum]
        [EVM_ENFORCED_OPTIONS, EVM_ENFORCED_OPTIONS],
    ],
    [
        bscContract,
        baseContract,
        [['LayerZero Labs', 'Google'], []],
        [15, 10], // [BNB Chain -> Base, Base -> BNB Chain]
        [EVM_ENFORCED_OPTIONS, EVM_ENFORCED_OPTIONS],
    ],
]

export default async function () {
    // Generate the connections config based on the pathways
    const connections = await generateConnectionsConfig(pathways)
    return {
        contracts: [{ contract: ethContract }, { contract: bscContract }, { contract: baseContract }],
        connections,
    }
}
