// @ts-nocheck
import React from 'react';

import Dashboard from '../components/dashboard.components';
import ReplayPlaylist from './replay-playlist.components';

export default class ReplayViewer extends React.Component<any, any> {
	render() {
		return (
			<div className="replay-container">
				<Dashboard />
				<ReplayPlaylist />
			</div>
		);
	}
}
