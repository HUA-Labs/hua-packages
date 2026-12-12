import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Timeline } from '../Timeline';

const items = [
  { id: '1', title: 'Task started', status: 'completed' as const },
  { id: '2', title: 'In review', status: 'active' as const },
  { id: '3', title: 'Deploy', status: 'pending' as const },
];

describe('Timeline', () => {
  it('should render timeline items', () => {
    render(<Timeline items={items} />);
    expect(screen.getByText('Task started')).toBeInTheDocument();
    expect(screen.getByText('In review')).toBeInTheDocument();
    expect(screen.getByText('Deploy')).toBeInTheDocument();
  });

  it('should render empty state when no items', () => {
    render(<Timeline items={[]} />);
    expect(screen.getByText('타임라인이 비어 있습니다')).toBeInTheDocument();
  });

  it('should render custom empty state', () => {
    render(<Timeline items={[]} emptyState={<div>No events</div>} />);
    expect(screen.getByText('No events')).toBeInTheDocument();
  });

  it('should render status labels', () => {
    render(<Timeline items={items} />);
    expect(screen.getByText('완료')).toBeInTheDocument();
    expect(screen.getByText('진행 중')).toBeInTheDocument();
    expect(screen.getByText('대기')).toBeInTheDocument();
  });

  it('should render description', () => {
    render(
      <Timeline items={[{ id: '1', title: 'T', description: 'A detailed description' }]} />
    );
    expect(screen.getByText('A detailed description')).toBeInTheDocument();
  });

  it('should render meta information', () => {
    render(
      <Timeline items={[{ id: '1', title: 'T', meta: 'v1.0.0' }]} />
    );
    expect(screen.getByText('v1.0.0')).toBeInTheDocument();
  });

  it('should render custom content', () => {
    render(
      <Timeline items={[{ id: '1', title: 'T', content: <span data-testid="custom">Extra</span> }]} />
    );
    expect(screen.getByTestId('custom')).toBeInTheDocument();
  });

  it('should render horizontal orientation', () => {
    const { container } = render(
      <Timeline items={items} orientation="horizontal" />
    );
    expect(container.querySelector('[data-orientation="horizontal"]')).toBeInTheDocument();
  });

  it('should format dates', () => {
    render(
      <Timeline
        items={[{ id: '1', title: 'T', date: '2026-01-15T10:30:00' }]}
        locale="en-US"
      />
    );
    const timeEl = document.querySelector('time');
    expect(timeEl).toBeInTheDocument();
  });

  it('should highlight specific item', () => {
    const { container } = render(
      <Timeline items={items} highlightedId="2" />
    );
    expect(container.querySelector('[data-highlighted="true"]')).toBeInTheDocument();
  });

  it('should apply size variants', () => {
    const { container, rerender } = render(<Timeline items={items} size="sm" />);
    expect(container.querySelector('[data-size="sm"]')).toBeInTheDocument();

    rerender(<Timeline items={items} size="lg" />);
    expect(container.querySelector('[data-size="lg"]')).toBeInTheDocument();
  });

  it('should hide connector when showConnector is false', () => {
    const { container } = render(
      <Timeline items={items} showConnector={false} />
    );
    expect(container.querySelectorAll('[data-connector="vertical"]').length).toBe(0);
  });

  it('should apply dot prop styles', () => {
    const { container } = render(<Timeline items={items} dot="p-4" />);
    expect(container.querySelector('[data-timeline-root]')).toBeInTheDocument();
  });
});

describe('Timeline locale', () => {
  it('keeps the visible badge and accessible status in sync across orientations', () => {
    const statuses = ['completed', 'active', 'pending', 'error', 'warning', 'info'] as const;
    const labels = ['Completed', 'Active', 'Pending', 'Error', 'Warning', 'Info'];
    const events = statuses.map(status => ({ id: status, title: '내 이벤트', status }));
    const { rerender } = render(<Timeline items={events} />);
    expect(screen.getByRole('list', { name: '타임라인' })).toBeInTheDocument();
    for (const orientation of ['vertical', 'horizontal'] as const) {
      rerender(<Timeline items={events} locale="en-US" orientation={orientation} />);
      expect(screen.getByRole('list', { name: 'Timeline' })).toBeInTheDocument();
      expect(screen.getAllByText('내 이벤트')).toHaveLength(6);
      for (const label of labels) {
        expect(screen.getByRole('img', { name: label })).toBeInTheDocument();
        if (orientation === 'vertical') expect(screen.getByText(label)).toBeInTheDocument();
      }
    }
  });

  it('translates only the default empty state', () => {
    const { rerender } = render(<Timeline items={[]} locale="en" />);
    expect(screen.getByText('The timeline is empty')).toBeInTheDocument();
    rerender(<Timeline items={[]} locale="en" emptyState="직접 입력" />);
    expect(screen.getByText('직접 입력')).toBeInTheDocument();
  });
});
