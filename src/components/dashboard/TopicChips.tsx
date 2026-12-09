interface TopicChipsProps {
  topics: Array<{ label: string; query: string }>;
  activeQuery: string;
  onSelectTopic: (query: string) => void;
}

export function TopicChips({
  topics,
  activeQuery,
  onSelectTopic,
}: TopicChipsProps) {
  const normalizedActive = activeQuery.trim().toLowerCase();

  return (
    <div className="hd-topic-chips">
      <span className="hd-topic-label">Suggested:</span>
      {topics.map((topic) => {
        const isActive =
          normalizedActive.length > 0 &&
          normalizedActive === topic.query.toLowerCase();
        return (
          <button
            key={topic.label}
            type="button"
            className={`hd-topic-chip ${isActive ? 'active' : ''}`}
            onClick={() => onSelectTopic(topic.query)}
          >
            {topic.label}
          </button>
        );
      })}
    </div>
  );
}
