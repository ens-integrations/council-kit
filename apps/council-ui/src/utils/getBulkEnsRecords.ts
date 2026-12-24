import { chains, transports } from "src/lib/wagmi";
import {
  BaseError,
  ContractFunctionRevertedError,
  PublicClient,
  createPublicClient,
} from "viem";
import { UsePublicClientReturnType } from "wagmi";

export type EnsRecords = Record<string, string | null>;

/**
 * Fetches ENS names in bulk using MultiCall.
 * @param {Array<string>} addresses - An array of addresses.
 * @param {PublicClient} client - The client whose chain is used for the lookups.
 * @returns {Record<string, string | null>} A record of addresses to ens name. The name is nullable.
 */
export async function getBulkEnsRecords(
  addresses: `0x${string}`[],
  client: PublicClient | UsePublicClientReturnType,
): Promise<EnsRecords> {
  const chain: any = client?.chain || chains[0];

  // ENS is only supported on mainnet, so we return null for all addresses
  if (chain.id !== 1) {
    return Object.fromEntries(addresses.map((address) => [address, null]));
  }

  const ensClient = createPublicClient({
    chain,
    transport: transports[chain.id],
    // The batch size is in bytes of calldata. A lookup is just under 300 bytes,
    // so this is about 100 lookups per call, which keeps it below RPC gas limits.
    batch: { multicall: { batchSize: 30_000 } },
  });

  const records = await Promise.all(
    addresses.map(async (address): Promise<[string, string | null]> => {
      try {
        return [address, await ensClient.getEnsName({ address })];
      } catch (error) {
        // The lookup reverts for malformed names, so we return null for those to
        // avoid failing the lookup of all the other addresses.
        if (
          error instanceof BaseError &&
          error.walk((e) => e instanceof ContractFunctionRevertedError)
        ) {
          return [address, null];
        }
        throw error;
      }
    }),
  );

  return Object.fromEntries(records);
}
