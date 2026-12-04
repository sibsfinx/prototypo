// @ts-nocheck
import React from 'react';
// import Signin from './signin.components';
// import Register from './register.components';
import pleaseWait from 'please-wait';

export default class NotLoggedIn extends React.Component<any, any> {
	componentWillMount() {
		pleaseWait.instance.finish();
	}
	render() {
		if (process.env.__SHOW_RENDER__) {
			console.log('[RENDER] NotLoggedIn');
		}
		return <div id="notloggedin">{this.props.children}</div>;
	}
}
