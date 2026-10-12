// Verbatim validateClaims from Wagalo 3e69fe8e9cd51acb47e88906526e7b783fa2fe51.
// Copyright upstream Wagalo contributors. SPDX-License-Identifier: AGPL-3.0-or-later
export function validateClaims(value: unknown, allowed: Set<string>) {
  const claims=(value as {claims?:unknown})?.claims;
  if(!Array.isArray(claims)||!claims.length||claims.length>30)throw new Error('Synthesis must contain 1–30 cited claims');
  for(const claim of claims)if(typeof claim.text!=='string'||!claim.text.trim()||claim.text.length>3000||!Array.isArray(claim.evidenceIds)||!claim.evidenceIds.length||claim.evidenceIds.some((id:unknown)=>typeof id!=='string'||!allowed.has(id)))throw new Error('Synthesis contains missing or unknown evidence references');
  return claims as {text:string;evidenceIds:string[]}[];
}

