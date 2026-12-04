// @ts-nocheck
import React from 'react';
import pleaseWait from 'please-wait';

export default class LibraryApp extends React.Component<any, any> {
	componentWillMount() {
		pleaseWait.instance.finish();
	}

	render() {
		return <div className="library-app">{this.props.children}</div>;
	}
}
