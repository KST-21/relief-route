"use client";

import { memo, useEffect, useMemo, useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import {
  Background,
  Controls,
  Handle,
  Position,
  ReactFlow,
  useNodesState,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Warehouse } from "lucide-react";
import { updateNodePositionAction } from "@/actions/route.actions";
import { UrgencyBadge } from "@/components/shared/badges";
import { cn } from "@/lib/utils";
import type { NetworkNode, NetworkRoad } from "@/services/route.service";
import type { UrgencyLevel } from "@/types/domain";

const subscribeNoop = () => () => {};

type GraphNodeData = {
  label: string;
  kind: "DEPOT" | "SHELTER";
  urgency: UrgencyLevel | null;
  name: string;
  distance: number | null;
  reachable: boolean;
  onPath: boolean;
  selected: boolean;
};
type GraphNode = Node<GraphNodeData, "location">;

// Both handles sit at the centre so straight edges join node centres.
const centreHandle = "size-px! min-w-0! min-h-0! border-0! bg-transparent! opacity-0 top-1/2! left-1/2! pointer-events-none";

const LocationNode = memo(({ data }: NodeProps<GraphNode>) => {
  const isDepot = data.kind === "DEPOT";
  return (
    <div
      className={cn(
        "relative min-w-28 rounded-xl border-2 bg-card px-3 py-2 text-card-foreground shadow-sm transition-shadow",
        isDepot && "border-primary bg-primary text-primary-foreground",
        !isDepot && data.onPath && "border-primary",
        !isDepot && !data.reachable && "border-dashed border-destructive",
        data.selected && "ring-4 ring-primary/30",
      )}
    >
      <Handle type="target" position={Position.Top} className={centreHandle} isConnectable={false} />
      <Handle type="source" position={Position.Top} className={centreHandle} isConnectable={false} />
      <div className="flex items-center gap-1.5 text-sm font-semibold">
        {isDepot ? <Warehouse className="size-4" aria-hidden /> : null}
        {data.label}
      </div>
      {isDepot ? (
        <p className="text-[0.7rem] opacity-80">{data.name}</p>
      ) : (
        <div className="mt-1 flex flex-col gap-1">
          {data.urgency ? <UrgencyBadge urgency={data.urgency} /> : null}
          <span className={cn("text-[0.7rem]", data.reachable ? "text-muted-foreground" : "font-medium text-destructive")}>
            {data.reachable ? `${data.distance} min from depot` : "Unreachable"}
          </span>
        </div>
      )}
    </div>
  );
});
LocationNode.displayName = "LocationNode";

const nodeTypes = { location: LocationNode };

export const NetworkGraph = ({
  nodes: networkNodes,
  roads,
  distances,
  highlightedRoadIds,
  highlightedNodeIds,
  selectedNodeId,
  onSelectShelterNode,
}: {
  nodes: NetworkNode[];
  roads: NetworkRoad[];
  distances: Map<string, number | null>;
  highlightedRoadIds: Set<string>;
  highlightedNodeIds: Set<string>;
  selectedNodeId: string | null;
  onSelectShelterNode: (nodeId: string) => void;
}) => {
  const { resolvedTheme } = useTheme();
  // The resolved theme is only known on the client; render "light" until hydrated.
  const mounted = useSyncExternalStore(subscribeNoop, () => true, () => false);

  const builtNodes = useMemo<GraphNode[]>(
    () =>
      networkNodes.map((node) => {
        const distance = node.kind === "DEPOT" ? 0 : (distances.get(node.id) ?? null);
        return {
          id: node.id,
          type: "location",
          position: node.position,
          data: {
            label: node.label,
            kind: node.kind,
            urgency: node.shelter?.urgency ?? null,
            name: node.depotName ?? node.shelter?.name ?? "",
            distance,
            reachable: node.kind === "DEPOT" || distance !== null,
            onPath: highlightedNodeIds.has(node.id),
            selected: node.id === selectedNodeId,
          },
        };
      }),
    [networkNodes, distances, highlightedNodeIds, selectedNodeId],
  );

  const [nodes, setNodes, onNodesChange] = useNodesState<GraphNode>(builtNodes);
  // Re-sync when server data or the selection changes.
  useEffect(() => setNodes(builtNodes), [builtNodes, setNodes]);

  const edges = useMemo<Edge[]>(
    () =>
      roads.map((road) => {
        const highlighted = highlightedRoadIds.has(road.id);
        const stroke = road.blocked
          ? "var(--destructive)"
          : highlighted
            ? "var(--primary)"
            : "var(--muted-foreground)";
        return {
          id: road.id,
          source: road.fromNodeId,
          target: road.toNodeId,
          type: "straight",
          animated: highlighted,
          label: road.blocked ? `${road.travelTime} min · blocked` : `${road.travelTime} min`,
          labelStyle: {
            fill: road.blocked ? "var(--destructive)" : highlighted ? "var(--primary)" : "var(--foreground)",
            fontWeight: highlighted || road.blocked ? 600 : 500,
            fontSize: 11,
          },
          labelBgStyle: { fill: "var(--card)" },
          labelBgPadding: [4, 2] as [number, number],
          labelBgBorderRadius: 4,
          style: {
            stroke,
            strokeWidth: highlighted ? 3.5 : 1.75,
            strokeDasharray: road.blocked ? "6 4" : undefined,
            opacity: road.blocked ? 0.85 : highlighted || highlightedRoadIds.size === 0 ? 1 : 0.55,
          },
        };
      }),
    [roads, highlightedRoadIds],
  );

  return (
    <div className="h-[460px] w-full overflow-hidden rounded-lg border bg-muted/30 md:h-[560px]">
      <ReactFlow<GraphNode, Edge>
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onNodeClick={(_, node) => node.data.kind === "SHELTER" && onSelectShelterNode(node.id)}
        onNodeDragStop={(_, node) => {
          void updateNodePositionAction(node.id, node.position);
        }}
        nodesConnectable={false}
        edgesFocusable={false}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        minZoom={0.3}
        maxZoom={2}
        forceColorMode={mounted && resolvedTheme === "dark" ? "dark" : "light"}
        proOptions={{ hideAttribution: true }}
        aria-label="Road network graph"
      >
        <Background gap={24} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
};
