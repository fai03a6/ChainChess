import { useState, useEffect } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { formatDistanceToNow, shortAddr } from "./utils";

const ADDR = import.meta.env.VITE_CONTRACT_ADDRESS as `0x${string}`;
const ABI = [
  { name: "createGame", type: "function", stateMutability: "nonpayable", inputs: [{ name: "opponent", type: "address" }], outputs: [{ name: "", type: "uint256" }] },
  { name: "accept", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "move", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }, { name: "notation", type: "string" }], outputs: [] },
  { name: "resign", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "getMoves", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ name: "", type: "string[]" }] },
  { name: "getMyGames", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256[]" }] },
  { name: "games", type: "function", stateMutability: "view", inputs: [{ name: "", type: "uint256" }], outputs: [{ name: "white", type: "address" }, { name: "black", type: "address" }, { name: "winner", type: "address" }, { name: "status", type: "uint8" }, { name: "createdAt", type: "uint256" }] },
  { name: "totalGames", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
] as const;

const ACCENT = "#d4d4d8";
const STATUS = ["⏳ Pending", "♟️ Active", "🏁 Finished", "🚫 Abandoned"];
const STATUS_COLORS = ["#fbbf24", "#4ade80", "#818cf8", "#64748b"];

function GameCard({ id, address, onRefetch }: { id: bigint; address?: string; onRefetch: () => void }) {
  const [moveNotation, setMoveNotation] = useState("");
  const { data: game, refetch } = useReadContract({ address: ADDR, abi: ABI, functionName: "games", args: [id] });
  const { data: moves } = useReadContract({ address: ADDR, abi: ABI, functionName: "getMoves", args: [id] });
  const { writeContract, isPending } = useWriteContract();
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });
  useEffect(() => { if (isSuccess) { refetch(); onRefetch(); } }, [isSuccess]);
  if (!game) return null;
  const g = game as any;
  const isWhite = address && g.white.toLowerCase() === address.toLowerCase();
  const isBlack = address && g.black.toLowerCase() === address.toLowerCase();
  const moveList = (moves as string[]) ?? [];
  const myColor = isWhite ? "White ♙" : isBlack ? "Black ♟️" : null;

  return (
    <div style={{ background: "#1e293b", borderRadius: 10, padding: "14px 16px", marginBottom: 10, borderLeft: `3px solid ${STATUS_COLORS[g.status]}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <span style={{ fontSize: 11, color: STATUS_COLORS[g.status], fontWeight: 700 }}>{STATUS[g.status]}</span>
        <span style={{ fontSize: 11, color: "#475569" }}>#{id.toString()} {myColor ? `• You: ${myColor}` : ""}</span>
      </div>
      <div style={{ fontSize: 12, color: "#94a3b8", marginBottom: 8 }}>
        ♙ {shortAddr(g.white)} vs ♟️ {shortAddr(g.black)}
      </div>
      {moveList.length > 0 && (
        <div style={{ background: "#0f172a", borderRadius: 6, padding: "6px 10px", marginBottom: 8, fontSize: 11, color: "#64748b", maxHeight: 60, overflowY: "auto" }}>
          {moveList.map((m, i) => <span key={i} style={{ marginRight: 8, color: i % 2 === 0 ? "#93c5fd" : "#f9a8d4" }}>{Math.floor(i/2)+1}{i%2===0?".":" ..."}  {m}</span>)}
        </div>
      )}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {(isBlack || isWhite) && g.status === 0 && isBlack && (
          <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "accept", args: [id] }, { onSuccess: h => setTxHash(h) })} disabled={isPending} style={{ padding: "5px 12px", background: "#4ade80", color: "#000", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: 700 }}>Accept</button>
        )}
        {g.status === 1 && (isWhite || isBlack) && (
          <>
            <input value={moveNotation} onChange={e => setMoveNotation(e.target.value)} placeholder="e.g. e4, Nf3..." style={{ flex: 1, minWidth: 100, background: "#0f172a", border: "1px solid #334155", borderRadius: 6, padding: "5px 8px", color: "#e2e8f0", fontSize: 12 }} />
            <button onClick={() => { writeContract({ address: ADDR, abi: ABI, functionName: "move", args: [id, moveNotation] }, { onSuccess: h => { setTxHash(h); setMoveNotation(""); } }); }} disabled={!moveNotation || isPending} style={{ padding: "5px 12px", background: ACCENT, color: "#000", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: 700 }}>Move</button>
            <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "resign", args: [id] }, { onSuccess: h => setTxHash(h) })} disabled={isPending} style={{ padding: "5px 10px", background: "#ef444422", color: "#ef4444", border: "1px solid #ef444444", borderRadius: 6, cursor: "pointer", fontSize: 12 }}>Resign</button>
          </>
        )}
        {g.status === 2 && g.winner !== "0x0000000000000000000000000000000000000000" && (
          <span style={{ color: "#4ade80", fontSize: 12 }}>🏆 {shortAddr(g.winner)} wins</span>
        )}
      </div>
    </div>
  );
}

export default function App() {
  const { address } = useAccount();
  const [tab, setTab] = useState<"games" | "create">("games");
  const [opponent, setOpponent] = useState("");
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();

  const { writeContract, isPending } = useWriteContract();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });
  const { data: total, refetch } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalGames" });
  const { data: myIds, refetch: refetchMy } = useReadContract({ address: ADDR, abi: ABI, functionName: "getMyGames", query: { enabled: !!address } });

  useEffect(() => { if (isSuccess) { refetch(); refetchMy(); setOpponent(""); setTxHash(undefined); setTab("games"); } }, [isSuccess]);

  const ids = (myIds as bigint[]) ?? [];

  return (
    <div style={{ minHeight: "100vh", background: "#080b14" }}>
      <div style={{ maxWidth: 600, margin: "0 auto", padding: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, color: ACCENT }}>♟️ ChainChess</div>
            <div style={{ fontSize: 12, color: "#64748b" }}>{total?.toString() ?? "0"} games on-chain</div>
          </div>
          <ConnectButton />
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
          {(["games", "create"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} style={{ flex: 1, padding: 8, borderRadius: 8, border: "none", cursor: "pointer", background: tab === t ? ACCENT : "#1e293b", color: "#000", fontWeight: 600, fontSize: 13 }}>
              {t === "games" ? "My Games" : "New Game"}
            </button>
          ))}
        </div>

        {tab === "games" && (
          !address ? <div style={{ textAlign: "center", color: "#64748b", padding: 40 }}>Connect wallet first</div> :
            ids.length === 0 ? <div style={{ textAlign: "center", color: "#64748b", padding: 40 }}>No games yet. Challenge someone!</div> :
              ids.map(id => <GameCard key={id.toString()} id={id} address={address} onRefetch={refetchMy} />)
        )}

        {tab === "create" && (
          <div style={{ background: "#1e293b", borderRadius: 12, padding: 20 }}>
            {!address ? <div style={{ textAlign: "center", color: "#64748b", padding: 24 }}>Connect wallet first</div> : (
              <>
                <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 8 }}>You play as <strong style={{ color: ACCENT }}>White ♙</strong></div>
                <input value={opponent} onChange={e => setOpponent(e.target.value)} placeholder="Opponent address (0x...)" style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 13, boxSizing: "border-box", marginBottom: 14 }} />
                <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "createGame", args: [opponent as `0x${string}`] }, { onSuccess: h => setTxHash(h) })} disabled={!opponent || isPending} style={{ width: "100%", padding: 12, background: opponent ? ACCENT : "#334155", color: "#000", border: "none", borderRadius: 8, cursor: opponent ? "pointer" : "not-allowed", fontWeight: 700, fontSize: 15 }}>
                  {isPending ? "Creating..." : isSuccess ? "✅ Game Created!" : "♟️ Create Game"}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
