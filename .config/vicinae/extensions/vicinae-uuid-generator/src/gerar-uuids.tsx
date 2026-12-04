import { randomUUID } from "node:crypto";
import { useState } from "react";
import {
  Action,
  ActionPanel,
  clearSearchBar,
  Clipboard,
  Form,
  Icon,
  List,
  showToast,
  Toast,
  useNavigation,
} from "@vicinae/api";

const MAX_QUANTITY = 500;

type Batch = {
  uuids: string[];
  marked: ReadonlySet<string>;
};

function generateBatch(quantity: number): Batch {
  return {
    uuids: Array.from({ length: quantity }, () => randomUUID()),
    marked: new Set(),
  };
}

async function copy(content: string, count: number) {
  try {
    await Clipboard.copy(content);
  } catch {
    await showToast(Toast.Style.Failure, "Não foi possível copiar");
    return;
  }

  await showToast(Toast.Style.Success, count === 1 ? "UUID copiado" : `${count} UUIDs copiados`);
}

function QuantityForm({ onGenerate }: { onGenerate: (quantity: number) => void }) {
  const { pop } = useNavigation();
  const [error, setError] = useState<string>();

  return (
    <Form
      navigationTitle="Gerar lote"
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="Gerar UUIDs"
            onSubmit={async ({ quantity }) => {
              const input = String(quantity ?? "").trim();
              const count = Number(input);
              if (!/^\d+$/.test(input) || count < 1 || count > MAX_QUANTITY) {
                setError(`Digite um número inteiro de 1 a ${MAX_QUANTITY}.`);
                return;
              }

              onGenerate(count);
              await pop();
              await clearSearchBar();
            }}
          />
        </ActionPanel>
      }
    >
      <Form.TextField
        id="quantity"
        title="Quantidade"
        placeholder="Ex.: 10"
        autoFocus
        error={error}
        onChange={() => setError(undefined)}
      />
    </Form>
  );
}

type BatchActionsProps = {
  uuid?: string;
  isMarked?: boolean;
  batch: { count: number; text: string; json: string };
  marked: { count: number; text: string };
  onGenerate: (quantity: number) => void;
  onToggle: (uuid: string) => void;
};

function BatchActions({ uuid, isMarked, batch, marked, onGenerate, onToggle }: BatchActionsProps) {
  return (
    <ActionPanel>
      <ActionPanel.Section>
        {uuid && (
          <Action title="Copiar UUID" icon={Icon.CopyClipboard} onAction={() => copy(uuid, 1)} />
        )}
        <Action.Push
          title="Gerar lote"
          icon={Icon.Plus}
          shortcut={{ modifiers: ["ctrl"], key: "g" }}
          target={<QuantityForm onGenerate={onGenerate} />}
        />
        {uuid && (
          <Action
            title={isMarked ? "Desmarcar UUID" : "Marcar UUID"}
            icon={isMarked ? Icon.CheckCircle : Icon.Circle}
            shortcut={{ modifiers: ["ctrl"], key: "m" }}
            onAction={() => onToggle(uuid)}
          />
        )}
      </ActionPanel.Section>
      <ActionPanel.Section>
        {marked.count > 0 && (
          <Action
            title={`Copiar selecionados (${marked.count})`}
            icon={Icon.CopyClipboard}
            shortcut={{ modifiers: ["ctrl", "shift"], key: "s" }}
            onAction={() => copy(marked.text, marked.count)}
          />
        )}
        <Action
          title="Copiar todos como texto"
          icon={Icon.CopyClipboard}
          shortcut={{ modifiers: ["ctrl", "shift"], key: "c" }}
          onAction={() => copy(batch.text, batch.count)}
        />
        <Action
          title="Copiar todos como JSON"
          icon={Icon.CopyClipboard}
          shortcut={{ modifiers: ["ctrl", "shift"], key: "j" }}
          onAction={() => copy(batch.json, batch.count)}
        />
      </ActionPanel.Section>
    </ActionPanel>
  );
}

export default function GenerateUuids() {
  const [batch, setBatch] = useState(() => generateBatch(1));

  const actions = {
    batch: {
      count: batch.uuids.length,
      text: batch.uuids.join("\n"),
      json: JSON.stringify(batch.uuids, null, 2),
    },
    marked: {
      count: batch.marked.size,
      text: batch.uuids.filter((uuid) => batch.marked.has(uuid)).join("\n"),
    },
    onGenerate(quantity: number) {
      setBatch(generateBatch(quantity));
    },
    onToggle(uuid: string) {
      setBatch((current) => {
        const marked = new Set(current.marked);
        if (!marked.delete(uuid)) marked.add(uuid);

        return { ...current, marked };
      });
    },
  };

  return (
    <List searchBarPlaceholder="Filtrar UUIDs" actions={<BatchActions {...actions} />}>
      <List.EmptyView title="Nenhum UUID encontrado" />
      <List.Section
        title={batch.uuids.length === 1 ? "1 UUID v4" : `${batch.uuids.length} UUIDs v4`}
        subtitle={batch.marked.size > 0 ? `${batch.marked.size} selecionados` : undefined}
      >
        {batch.uuids.map((uuid) => {
          const isMarked = batch.marked.has(uuid);
          return (
            <List.Item
              key={uuid}
              id={uuid}
              title={uuid}
              accessories={isMarked ? [{ icon: Icon.CheckCircle, tooltip: "Selecionado" }] : undefined}
              actions={<BatchActions {...actions} uuid={uuid} isMarked={isMarked} />}
            />
          );
        })}
      </List.Section>
    </List>
  );
}
