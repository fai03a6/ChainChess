// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract ChainChess {
    enum GameStatus { Pending, Active, Finished, Abandoned }
    struct Game {
        address white;
        address black;
        string[] moves;
        address winner;
        GameStatus status;
        uint256 createdAt;
    }

    Game[] public games;
    mapping(address => uint256[]) private myGames;

    function createGame(address opponent) external returns (uint256) {
        uint256 id = games.length;
        games.push();
        Game storage g = games[id];
        g.white = msg.sender;
        g.black = opponent;
        g.status = GameStatus.Pending;
        g.createdAt = block.timestamp;
        myGames[msg.sender].push(id);
        myGames[opponent].push(id);
        return id;
    }

    function accept(uint256 id) external {
        Game storage g = games[id];
        require(g.black == msg.sender, "Not opponent");
        require(g.status == GameStatus.Pending, "Not pending");
        g.status = GameStatus.Active;
    }

    function move(uint256 id, string calldata notation) external {
        Game storage g = games[id];
        require(g.status == GameStatus.Active, "Not active");
        require(g.white == msg.sender || g.black == msg.sender, "Not player");
        g.moves.push(notation);
    }

    function resign(uint256 id) external {
        Game storage g = games[id];
        require(g.white == msg.sender || g.black == msg.sender, "Not player");
        require(g.status == GameStatus.Active, "Not active");
        g.status = GameStatus.Finished;
        g.winner = (msg.sender == g.white) ? g.black : g.white;
    }

    function getMoves(uint256 id) external view returns (string[] memory) { return games[id].moves; }
    function getMyGames() external view returns (uint256[] memory) { return myGames[msg.sender]; }
    function totalGames() external view returns (uint256) { return games.length; }
}
