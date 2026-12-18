// The full 16-contract campaign, assembled from both halves, with an id lookup.

import { CONTRACTS_A } from './contracts-a.js';
import { CONTRACTS_B } from './contracts-b.js';

export const CONTRACTS = [...CONTRACTS_A, ...CONTRACTS_B];

export const CONTRACT_BY_ID = Object.fromEntries(
  CONTRACTS.map((contract) => [contract.id, contract]),
);
